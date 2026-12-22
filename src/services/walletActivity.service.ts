// src/services/walletActivity.service.ts
import { BaseApiService, type APIResponse } from './api.service';
import { cacheManager } from '@/utils/cache.utils';

/**
 * All event types surfaced in the wallet activity feed.
 * buy/sell — key trades
 * stake/unstake — staking operations
 * claim — staking reward claims
 * governance_vote — governance votes
 */
export type WalletActivityEventType =
	| 'buy'
	| 'sell'
	| 'stake'
	| 'unstake'
	| 'claim'
	| 'governance_vote';

/**
 * Single wallet activity entry returned from the activity feed.
 *
 * Covers all six event types. Fields that are not relevant to a given
 * event type are left undefined (e.g. `proposalId` only appears for
 * governance_vote events; `amount`/`price` are omitted for claim events).
 */
export interface WalletActivityTrade {
	id: string;
	type: WalletActivityEventType;
	/** Raw creator identifier from the API — never shown in the UI. */
	creatorId: string;
	/** Human-readable key / creator name used for display. */
	creatorHandle: string;
	/** Number of keys involved (undefined for claim / governance_vote). */
	amount?: number;
	/** Price per key in XLM (undefined for stake / unstake / claim / governance_vote). */
	price?: number;
	timestamp: number;
	txHash: string;
	status: 'completed' | 'pending' | 'failed';
	/** Only set for governance_vote events. */
	proposalId?: string;
	/** Vote direction — only set for governance_vote events. */
	voteChoice?: 'for' | 'against' | 'abstain';
}

export interface WalletActivityPage {
	trades: WalletActivityTrade[];
	/**
	 * The next page token. Returning `null` signals "no more pages"
	 * which stops the infinite query from refetching.
	 */
	nextPage: number | null;
}

export interface GetWalletActivityParams {
	address: string;
	/** 1-indexed page number. */
	page: number;
	/** Page size; defaults to the backend's first-page count. */
	limit?: number;
}

// ─── Service ─────────────────────────────────────────────────────────────────

const ACTIVITY_CACHE_PREFIX = 'wallet_activity_';
const ACTIVITY_PAGE_TTL_MS = 15_000;

class WalletActivityService extends BaseApiService {
	async getWalletActivity({
		address,
		page,
		limit,
	}: GetWalletActivityParams): Promise<WalletActivityPage> {
		const cacheKey = `${ACTIVITY_CACHE_PREFIX}${address}_${page}_${limit ?? 'default'}`;
		const cached = cacheManager.get<WalletActivityPage>(cacheKey);
		if (cached) return cached;

		try {
			const response = await this.api.get<APIResponse<WalletActivityPage>>(
				`/wallet/${address}/activity`,
				{ params: { page, ...(limit ? { limit } : {}) } }
			);

			const data = response.data.data;
			cacheManager.set(cacheKey, data, ACTIVITY_PAGE_TTL_MS);
			return data;
		} catch (error) {
			// No invented activity (#1527): the feed shows its error state.
			throw this.handleError(error);
		}
	}
}

export const walletActivityService = new WalletActivityService();

/**
 * Convenience wrapper exposing the service call as a plain function so
 * it can be swapped via `vi.spyOn` from integration tests without needing
 * to mock the service class instance itself.
 */
export async function fetchWalletActivityPage(
	address: string,
	page: number
): Promise<WalletActivityPage> {
	return walletActivityService.getWalletActivity({ address, page });
}
