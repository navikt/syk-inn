import { TerminalIcon } from '@navikt/aksel-icons'
import { BodyShort, Heading, List } from '@navikt/ds-react'
import { PageBlock } from '@navikt/ds-react/Page'
import React, { ReactElement } from 'react'

import { isDevGcp } from '#lib/env'

import { LegeOgBehandlerTelefonen } from '../help/LegeOgBehandlerTelefonen'
import { SessionIdInfo } from '../help/SessionIdInfo'

export function InternalError(): ReactElement {
    return (
        <PageBlock as="main" width="xl" gutters className="pt-4">
            <div className="max-w-prose">
                <Heading size="large" spacing>
                    Oi! Her har det skjedd en midlertidig feil
                </Heading>
                <BodyShort spacing>Dette tyder på et midlertidig problem hos Nav</BodyShort>
                <LegeOgBehandlerTelefonen />
            </div>
            {isDevGcp && <DevGcpErrorInfo why="Behandler har ikke sykmeldingsrett" />}
        </PageBlock>
    )
}

export function DevGcpErrorInfo({ why }: { why: string }): ReactElement | null {
    if (!isDevGcp) return null

    return (
        <div className="max-w-prose mt-8 bg-ax-bg-default p-4 rounded-xl">
            <Heading level="3" size="small" spacing className="flex flex-row gap-3 items-center -mt-1">
                <TerminalIcon aria-hidden />
                Teknisk debug for dev-gcp
            </Heading>
            <BodyShort spacing>{why}</BodyShort>
            <BodyShort spacing>
                For å se nøyaktig hva som gikk galt, kan du enten sjekke loggene eller OTEL-tracing. Lenkene under må{' '}
                <span className="font-ax-bold">KOPIERES</span> og åpnes på din faktiske maskin, det er ikke vits å åpne
                den i WinVerify1.
            </BodyShort>
            <List className="py-4">
                <List.Item>
                    <span>Logger: </span>
                    <a href="https://grafana.nav.cloud.nais.io/goto/QYbT-ZSvg?orgId=1">Kopier meg</a>
                    <span> (syk-inn dashboard i dev)</span>
                </List.Item>
                <List.Item>
                    <span>Traces: </span>
                    <a href="https://grafana.nav.cloud.nais.io/goto/GcvoaZSDg?orgId=1">Kopier meg</a>
                    <span> (error traces de siste 60 minuttene)</span>
                </List.Item>
            </List>
            <SessionIdInfo>
                <BodyShort>(Mest sannsynligvis ikke relevant for denne feilen)</BodyShort>
            </SessionIdInfo>
        </div>
    )
}
