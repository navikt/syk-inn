import { logger } from '@navikt/next-logger'
import { redirect } from 'next/navigation'
import React, { ReactElement } from 'react'

import { NoValidHPR } from '#components/errors/NoValidHPR'
import { DemoHeader } from '#components/user-warnings/DemoHeader'
import { LoggedOutWarning } from '#components/user-warnings/LoggedOutWarning'
import { NonPilotUserWarning } from '#components/user-warnings/NonPilotUserWarning'
import { getHelseIdBehandler, validateHelseIdAccessToken } from '#core/auth/helseid/helseid'
import { HelseIdPaths } from '#core/providers/ModePaths'
import { HelseIdModeProvider } from '#core/providers/Modes'
import { Providers } from '#core/providers/Providers'
import { behandlerApiClient } from '#core/services/behandler/behandler-api-clients'
import { hasAcceptedBruksvilkar } from '#core/services/bruksvilkar/bruksvilkar-service'
import { ToggleProvider } from '#core/toggles/context'
import { getFlag, getUserlessToggles, getUserToggles, toToggleMap, UnleashClient } from '#core/toggles/unleash'
import { HydratePersistedUserFromSession } from '#data-layer/helseid/persistent-user/HydratePersistedUserFromSession'
import { LazyDevTools } from '#dev/tools/LazyDevTools'
import { HelseIdHeader } from '#features/helseid/HelseIdHeader'
import { isDemo, isLocal } from '#lib/env'
import { failSpan, spanServerAsync } from '#lib/otel/server'
import metrics from '#lib/prometheus/metrics'

import { InternalError, NoBehandlerError, NoSykmeldingsrett } from './start-errors'

async function StandaloneLoggedInLayout({ children }: LayoutProps<'/'>): Promise<ReactElement> {
    const rootData = await getRootStandaloneData()

    if ('error' in rootData) {
        switch (rootData.error) {
            case 'INTERNAL_ERROR':
                return (
                    <>
                        {(isLocal || isDemo) && <DemoHeader />}
                        <InternalError />
                    </>
                )
            case 'NO_HPR':
                return (
                    <>
                        {(isLocal || isDemo) && <DemoHeader />}
                        <NoValidHPR />
                    </>
                )
            case 'NO_SESSION':
                return (
                    <>
                        {(isLocal || isDemo) && <DemoHeader />}
                        <NoBehandlerError />
                    </>
                )
            case 'NON_PILOT_USER':
                return (
                    <>
                        {(isLocal || isDemo) && <DemoHeader />}
                        <NonPilotUserWarning />
                    </>
                )
            case 'NO_SYKMELDINGSRETT':
                return (
                    <>
                        {(isLocal || isDemo) && <DemoHeader />}
                        <NoSykmeldingsrett
                            type={rootData.type}
                            grunn={rootData.grunn}
                            helsepersonellkategori={rootData.helsepersonellkategori}
                        />
                    </>
                )
        }
    }

    return (
        <HelseIdModeProvider>
            <Providers graphqlPath={HelseIdPaths.graphql}>
                <HydratePersistedUserFromSession />
                <HelseIdHeader behandler={rootData.behandler} />
                {(isLocal || isDemo) && <DemoHeader />}
                <ToggleProvider toggles={toToggleMap(rootData.toggles)}>
                    {children}
                    <LoggedOutWarning />
                    {(isLocal || isDemo) && <LazyDevTools />}
                </ToggleProvider>
            </Providers>
        </HelseIdModeProvider>
    )
}

type RootStandaloneData =
    | {
          error: 'NO_HPR' | 'NO_SESSION' | 'NON_PILOT_USER' | 'INTERNAL_ERROR'
      }
    | {
          error: 'NO_SYKMELDINGSRETT'
          type: 'IKKE_SYKMELDINGSRETT' | 'SUSPENDERT'
          helsepersonellkategori: string[]
          grunn: string[]
      }
    | {
          behandler: { navn: string; hpr: string }
          toggles: UnleashClient
      }

async function getRootStandaloneData(): Promise<RootStandaloneData> {
    return spanServerAsync('HelseID.getRootStandaloneData', async (span) => {
        const [toggles, behandler] = await spanServerAsync('OpenLayout toggles', async () => {
            const userInfo = await getHelseIdBehandler()
            if (userInfo?.hpr == null) {
                return [await getUserlessToggles(), userInfo]
            }
            return [await getUserToggles(userInfo.hpr), userInfo]
        })

        const validToken = await validateHelseIdAccessToken()
        if (!validToken) {
            metrics.appLoadErrorsTotal.inc({ mode: 'HelseID', error_type: 'INVALID_TOKEN' })

            return { error: 'NO_SESSION' }
        }

        if (behandler == null) {
            metrics.appLoadErrorsTotal.inc({ mode: 'HelseID', error_type: 'NO_BEHANDLER' })

            return { error: 'NO_SESSION' }
        }

        if (behandler.hpr == null) {
            metrics.appLoadErrorsTotal.inc({ mode: 'HelseID', error_type: 'NO_HPR' })

            return { error: 'NO_HPR' }
        }

        const sykmeldingsrett = await behandlerApiClient.getBehandlerSykmeldingsrett(behandler.hpr)
        if ('errorType' in sykmeldingsrett) {
            failSpan.silently(span, `Unable to tsm-behandler: ${sykmeldingsrett.errorType}`)
            return { error: 'INTERNAL_ERROR' }
        }

        if (sykmeldingsrett.type === 'SUSPENDERT' || sykmeldingsrett.type === 'IKKE_SYKMELDINGSRETT') {
            return {
                error: 'NO_SYKMELDINGSRETT',
                type: sykmeldingsrett.type,
                helsepersonellkategori: sykmeldingsrett.helsepersonellkategori,
                grunn: sykmeldingsrett.type === 'SUSPENDERT' ? sykmeldingsrett.grunn.map(({ tekst }) => tekst) : [],
            } satisfies RootStandaloneData
        }

        metrics.appLoadsTotal.inc({ hpr: behandler.hpr, mode: 'HelseID' })

        if (!getFlag('PILOT_USER', toggles)) {
            metrics.appLoadErrorsTotal.inc({ mode: 'HelseID', error_type: 'NON_PILOT_USER' })

            logger.warn(`Non-pilot user has accessed the app, HPR: ${behandler.hpr}`)
            return { error: 'NON_PILOT_USER' }
        }

        const acceptedBruksvilkar = await hasAcceptedBruksvilkar(behandler.hpr)
        span.setAttribute('PilotUser.bruskvilkar.acceptedAt', acceptedBruksvilkar?.acceptedAt ?? 'never')
        span.setAttribute('PilotUser.bruksvilkar.stale', acceptedBruksvilkar?.stale ? 'yes' : 'no')

        if (acceptedBruksvilkar?.acceptedAt == null || acceptedBruksvilkar.stale) {
            logger.info(
                `User needs to sign (is stale: ${acceptedBruksvilkar?.stale ? 'yes' : 'no'}) the bruksvilkår, HPR: ${behandler.hpr})`,
            )

            redirect(`/bruksvilkar`)
        }

        return {
            behandler: {
                hpr: behandler.hpr,
                navn: behandler.navn,
            },
            toggles,
        } satisfies RootStandaloneData
    })
}

export default StandaloneLoggedInLayout
