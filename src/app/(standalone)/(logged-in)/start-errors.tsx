'use client'

import { BodyShort, Button, Heading } from '@navikt/ds-react'
import { PageBlock } from '@navikt/ds-react/Page'
import React, { ReactElement } from 'react'

import { LegeOgBehandlerTelefonen } from '#components/help/LegeOgBehandlerTelefonen'
import { kategorinavn } from '#data-layer/common/kodeverk'

export function NoBehandlerError(): ReactElement {
    return (
        <PageBlock as="main" width="xl" gutters className="pt-4">
            <div className="max-w-prose">
                <Heading size="large" spacing>
                    Du har blitt logget ut
                </Heading>
                <BodyShort spacing>Du har blitt logget ut av sykmeldingsløsningen for denne pasienten.</BodyShort>
                <BodyShort spacing>
                    Du kan prøve å laste siden på nytt, dersom dette ikke fungerer, må du må gjenåpne applikasjonen fra
                    ditt journalsystem.
                </BodyShort>
                <div className="flex gap-3 justify-end mt-8">
                    <Button
                        data-color="neutral"
                        type="button"
                        variant="secondary"
                        onClick={() => window.location.reload()}
                    >
                        Last siden på nytt
                    </Button>
                </div>
            </div>
        </PageBlock>
    )
}

type Props = { type: 'IKKE_SYKMELDINGSRETT' | 'SUSPENDERT'; helsepersonellkategori: string[]; grunn: string[] }

export function NoSykmeldingsrett({ type, helsepersonellkategori, grunn }: Props): ReactElement {
    const kategorier = helsepersonellkategori.map((kode) => kategorinavn.get(kode) ?? kode)
    const kategoriliste = new Intl.ListFormat('nb-NO', { type: 'conjunction' }).format(kategorier)

    let tekst
    switch (type) {
        case 'IKKE_SYKMELDINGSRETT':
            tekst = (
                <>
                    Du er ikke registrert som lege, tannlege, kiropraktor eller manuellterapeut.
                    {kategoriliste && (
                        <>
                            <br />
                            Registrert som: {kategoriliste}
                        </>
                    )}
                </>
            )
            break
        case 'SUSPENDERT':
            tekst = (
                <>
                    Sykmeldingsretten din er suspendert.
                    {grunn.length > 0 && (
                        <>
                            <br />
                            Begrunnelse: {grunn.join('; ')}
                        </>
                    )}
                </>
            )
            break
    }

    return (
        <PageBlock as="main" width="xl" gutters className="pt-4">
            <div className="max-w-prose">
                <Heading size="large" spacing>
                    Du har ikke sykmeldingsrett
                </Heading>
                <BodyShort spacing>{tekst} </BodyShort>
            </div>
        </PageBlock>
    )
}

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
        </PageBlock>
    )
}
