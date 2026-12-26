import { BaseApiService, type APIResponse } from './api.service';
import {
	normalizeFeeSplitConfig,
	type FeeSplitConfig,
} from '@/utils/feeSplit.utils';

export interface FetchKeyFeeSplitOptions {
	signal?: AbortSignal;
}

class KeyFeeSplitService extends BaseApiService {
	/**
	 * Fetch how a key's trade fee is split between the protocol treasury,
	 * creator earnings, and the LP reward pool from `GET /keys/:id/fee-split`.
	 * Returns `null` on 404 or empty payloads so the confirmation modal can
	 * hide the section when no split is configured.
	 */
	async getKeyFeeSplit(
		keyId: string,
		options?: FetchKeyFeeSplitOptions
	): Promise<FeeSplitConfig | null> {
		try {
			const response = await this.api.get<APIResponse<unknown> | unknown>(
				`/keys/${encodeURIComponent(keyId)}/fee-split`,
				options?.signal ? { signal: options.signal } : undefined
			);
			const body = response.data;
			const payload =
				typeof body === 'object' && body !== null && 'data' in body
					? (body as APIResponse<unknown>).data
					: body;
			return normalizeFeeSplitConfig(payload);
		} catch (error) {
			const apiError = this.handleError(error);
			if (apiError.status === 404) {
				return null;
			}
			throw apiError;
		}
	}
}

export const keyFeeSplitService = new KeyFeeSplitService();

export function fetchKeyFeeSplit(
	keyId: string,
	options?: FetchKeyFeeSplitOptions
): Promise<FeeSplitConfig | null> {
	return keyFeeSplitService.getKeyFeeSplit(keyId, options);
}
