import { YogaInitialContext } from 'graphql-yoga'

import { getHelseIdBehandler, validateHelseIdAccessToken } from '#core/auth/helseid/helseid'
import { behandlerApiClient } from '#core/services/behandler/behandler-api-clients'
import { failSpan, spanServerAsync } from '#lib/otel/server'

import { assertIsPilotUser } from '../common/pilot-user-utils'
import { CommonGraphqlContext } from '../graphql/common-context'
import { getCurrentPatientFromExtension } from '../graphql/yoga-utils'

import { NoHelseIdSession } from './error/Errors'

const OtelNamespace = 'GraphQL(HelseID).context'

export type HelseIdGraphqlContext = CommonGraphqlContext

export const createHelseIdResolverContext = async (context: YogaInitialContext): Promise<HelseIdGraphqlContext> => {
    return spanServerAsync(OtelNamespace, async (span) => {
        const validToken = await validateHelseIdAccessToken()
        if (!validToken) {
            failSpan(span, 'Invalid or missing HelseID token')
            throw NoHelseIdSession()
        }

        const behandler = await getHelseIdBehandler()
        if (behandler?.hpr == null) {
            failSpan(span, 'Behandler without HPR (HelseID)')
            throw NoHelseIdSession()
        }

        const sykmeldingsrett = await behandlerApiClient.getBehandlerSykmeldingsrett(behandler.hpr)
        if ('errorType' in sykmeldingsrett) {
            failSpan.silently(span, `Unable to tsm-behandler: ${sykmeldingsrett.errorType}`)
            throw NoHelseIdSession()
        }
        if (sykmeldingsrett.type === 'SUSPENDERT' || sykmeldingsrett.type === 'IKKE_SYKMELDINGSRETT') {
            throw NoHelseIdSession()
        }

        try {
            await assertIsPilotUser(behandler.hpr)
        } catch {
            failSpan(span, 'Non pilot user in GQL')
            throw NoHelseIdSession()
        }

        const currentPatientIdent = getCurrentPatientFromExtension(context.params.extensions)
        span.setAttribute(`${OtelNamespace}.hasPatientIdent`, currentPatientIdent != null)

        return {
            behandler: { hpr: behandler.hpr, navn: behandler.navn, epost: null },
            patientIdent: currentPatientIdent,
        }
    })
}
