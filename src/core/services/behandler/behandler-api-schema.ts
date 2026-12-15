import * as z from 'zod'

const sykmeldendeHelsepersonellKategoriSchema = z.enum(['LE', 'TL', 'KI', 'MT'])

const suspenderingsgrunnSchema = z.object({
    kode: z.string(),
    tekst: z.string(),
    system: z.string(),
})

export const sykmeldingsrettResponseSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('SYKMELDINGSRETT'),
        helsepersonellkategori: z.array(sykmeldendeHelsepersonellKategoriSchema),
    }),
    z.object({
        type: z.literal('IKKE_SYKMELDINGSRETT'),
        helsepersonellkategori: z.array(z.string()),
    }),
    z.object({
        type: z.literal('SUSPENDERT'),
        helsepersonellkategori: z.array(sykmeldendeHelsepersonellKategoriSchema),
        grunn: z.array(suspenderingsgrunnSchema),
    }),
])

export type SykmeldingsrettResponse = z.infer<typeof sykmeldingsrettResponseSchema>
