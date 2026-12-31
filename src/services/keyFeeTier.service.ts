import { BaseApiService, type APIResponse } from './api.service';
import {
	normalizeKeyFeeTier,
	type KeyFeeTier,
} from '@/utils/keyFeeTier.utils';

class KeyFeeTierService extends BaseApiService {
	/**
	 * Fetch active fee tier, 24h volume contribution, and next-tier thresholds
	 * from `GET /keys/:id/fee-tier`. Returns `null` on 404 or empty payloads so
	 * keys without tiered fee schedules stay uncluttered.
	 */
	async getKeyFeeTier(
		keyId: string,
		walletAddress?: string | null
	): Promise<KeyFeeTier | null> {
		try {
			const response = await this.api.get<APIResponse<unknown> | unknown>(
				`/keys/${encodeURIComponent(keyId)}/fee-tier`,
				walletAddress ? { params: { wallet: walletAddress } } : undefined
			);
			const body = response.data;
			const payload =
				typeof body === 'object' && body !== null && 'data' in body
					? (body as APIResponse<unknown>).data
					: body;
			return normalizeKeyFeeTier(payload);
		} catch (error) {
			const apiError = this.handleError(error);
			if (apiError.status === 404) {
				return null;
			}
			throw apiError;
		}
	}
}

export const keyFeeTierService = new KeyFeeTierService();

export function fetchKeyFeeTier(
	keyId: string,
	walletAddress?: string | null
): Promise<KeyFeeTier | null> {
	return keyFeeTierService.getKeyFeeTier(keyId, walletAddress);
}
