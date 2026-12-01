import { NextRequest } from 'next/server'

import { getHelseIdBehandler, validateHelseIdAccessToken } from '#core/auth/helseid/helseid'
import { getOrCreatePdf } from '#core/pdf/pdf-service'
import { sykInnApiClient } from '#core/services/syk-inn-api/syk-inn-api-client'
import { failSpan, spanServerAsync } from '#lib/otel/server'

export async function GET(_: NextRequest, { params }: RouteContext<'/pdf/[sykmeldingId]'>): Promise<Response> {
    return spanServerAsync('HelseID.pdf-route', async (span) => {
        const { sykmeldingId } = await params
        const validToken = await validateHelseIdAccessToken()
        if (!validToken) {
            failSpan(span, 'Invalid or missing HelseID token')
            return new Response('Internal server error', { status: 500 })
        }

        const behandler = await getHelseIdBehandler()
        if (behandler?.hpr == null) {
            failSpan(span, 'Behandler without HPR (HelseID)')
            return new Response('Internal server error', { status: 500 })
        }

        const sykmelding = await sykInnApiClient.getSykmelding(sykmeldingId, behandler.hpr)
        if ('errorType' in sykmelding) {
            failSpan(span, `Failed to get sykmelding: ${sykmelding.errorType}`)
            return new Response('Internal server error', { status: 500 })
        }

        if (sykmelding.kind === 'redacted') {
            failSpan(span, `Sykmelding is redacted, cannot generate PDF`)
            return new Response('Internal server error', { status: 500 })
        }

        try {
            const pdf = await getOrCreatePdf(sykmelding)
            if (!pdf.ok) {
                failSpan(span, `Failed to get or create PDF, cause: ${pdf.error}`)
                return new Response('Internal server error', { status: 500 })
            }

            span.setAttributes({
                'pdf.source': pdf.source,
                'pdf.sykmeldingId': sykmeldingId,
            })

            return new Response(pdf.pdf, {
                headers: {
                    'Content-Type': 'application/pdf',
                    'Content-Disposition': 'inline; filename="sykmelding.pdf"',
                    'Cache-Control': 'private, no-store',
                },
                status: 200,
            })
        } catch (e) {
            failSpan(
                span,
                `Failed to display PDF from bucket`,
                e instanceof Error ? e : new Error('Unknown error', { cause: e }),
            )
            return new Response('Internal server error', { status: 500 })
        }
    })
}
