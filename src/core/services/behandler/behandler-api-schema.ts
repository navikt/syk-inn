import * as z from 'zod'

const sykmeldendeHelsepersonellKategoriSchema = z.enum(['LE', 'TL', 'KI', 'MT'])

const harSykmeldingsrettSchema = z.object({
    type: z.literal('SYKMELDINGSRETT'),
    helsepersonellkategori: z.array(sykmeldendeHelsepersonellKategoriSchema),
})

export type IkkeSykmeldingsrett = z.infer<typeof ikkeSykmeldingsrettSchema>
const ikkeSykmeldingsrettSchema = z.object({
    type: z.literal('IKKE_SYKMELDINGSRETT'),
    // TODO: Pluralifisere tsm-behandler
    helsepersonellkategori: z.array(z.string()),
})

export type Suspendert = z.infer<typeof suspendertSchema>
const suspendertSchema = z.object({
    type: z.literal('SUSPENDERT'),
    helsepersonellkategori: z.array(sykmeldendeHelsepersonellKategoriSchema),
    grunn: z.array(
        z.object({
            kode: z.string(),
            tekst: z.string(),
            system: z.string(),
        }),
    ),
})

export type Sykmeldingsrett = z.infer<typeof sykmeldingsrettSchema>
export const sykmeldingsrettSchema = z.discriminatedUnion('type', [
    harSykmeldingsrettSchema,
    ikkeSykmeldingsrettSchema,
    suspendertSchema,
])

export type IngenTilgang = IkkeSykmeldingsrett | Suspendert
