import { BaseApiService, type APIResponse } from './api.service';
import type { BalanceCheckpoint } from '@/types/balanceHistory.types';

class BalanceHistoryService extends BaseApiService {
	/**
	 * Reads historical balance checkpoints for an address and optional key through indexer endpoint.
	 */
	async getBalanceCheckpoints(
		address: string,
		keyId?: string,
		range: string = 'all'
	): Promise<BalanceCheckpoint[]> {
		if (!address) return [];

		try {
			const response = await this.api.get<APIResponse<BalanceCheckpoint[]>>(
				`/wallets/${address}/checkpoints`,
				{ params: { keyId: keyId || undefined, range } }
			);
			return response.data.data ?? [];
		} catch (error) {
			// No invented checkpoints (#1527): let the chart show its error state.
			throw this.handleError(error);
		}
	}
}

export const balanceHistoryService = new BalanceHistoryService();
