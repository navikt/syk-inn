import { isDemo, isE2E, isLocal } from '#lib/env'

import { ApiFetchErrors, fetchInternalAPI } from '../api-fetcher'

import { Sykmeldingsrett, sykmeldingsrettSchema } from './behandler-api-schema'

export const behandlerApiClient = {
    getBehandlerSykmeldingsrett: async (
        hpr: string,
    ): Promise<Sykmeldingsrett | ApiFetchErrors<'BEHANDLER_NOT_FOUND'>> => {
        if (isLocal || isDemo || isE2E) {
            return { type: 'IKKE_SYKMELDINGSRETT', helsepersonellkategori: ['JO', 'OS'] }
        }

        return fetchInternalAPI({
            api: 'tsm-behandler',
            path: `/api/behandler/${encodeURIComponent(hpr)}/sykmeldingsrett`,
            method: 'GET',
            responseSchema: sykmeldingsrettSchema,
            onApiError: (response) => (response.status === 404 ? 'BEHANDLER_NOT_FOUND' : undefined),
        })
    },
}
