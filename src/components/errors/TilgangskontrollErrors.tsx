import { BodyShort, Heading, List } from '@navikt/ds-react'
import { ListItem } from '@navikt/ds-react/List'
import { PageBlock } from '@navikt/ds-react/Page'
import React, { ReactElement } from 'react'

import { IkkeSykmeldingsrett, IngenTilgang, Suspendert } from '#core/services/behandler/behandler-api-schema'
import { kategorinavn } from '#data-layer/common/kodeverk'

export function NoSykmeldingsrett({ access }: { access: IngenTilgang }): ReactElement {
    return (
        <PageBlock as="main" width="xl" gutters className="pt-4">
            <div className="max-w-prose">
                <Heading size="large" spacing>
                    Du har ikke sykmeldingsrett :'(
                </Heading>
                {access.type === 'IKKE_SYKMELDINGSRETT' ? (
                    <IkkeSykmeldingsrettError access={access} />
                ) : (
                    <SuspendertError access={access} />
                )}
            </div>
        </PageBlock>
    )
}

function IkkeSykmeldingsrettError({ access }: { access: IkkeSykmeldingsrett }): ReactElement {
    const kategorier: string[] = access.helsepersonellkategori.map(
        (kode) => kategorinavn[kode] ?? `"${kode}" (ukjent kategori)`,
    )
    const formatertKategorier = new Intl.ListFormat('nb-NO', { type: 'conjunction' }).format(kategorier)

    return (
        <div>
            <BodyShort spacing>
                Det er kun lege, tannlege, kiropraktor eller manuellterapeut som kan sykmelde.
            </BodyShort>
            <BodyShort>Du er registrert i helsepersonellregisteret som {formatertKategorier}.</BodyShort>
        </div>
    )
}

function SuspendertError({ access }: { access: Suspendert }): ReactElement {
    return (
        <div>
            <BodyShort spacing>Sykmeldingsretten din er suspendert i helsepersonellregisteret.</BodyShort>
            <BodyShort spacing>Begrunnelsen til at du er suspendert er:</BodyShort>
            <List as="ul">
                {access.grunn.map((it) => (
                    <ListItem key={it.kode}>{it.tekst}</ListItem>
                ))}
            </List>
        </div>
    )
}
