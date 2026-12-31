import { type APIResponse } from '../api.service';
import type { CourseServiceHost } from '../serviceHost';
import type {
  PriceHistoryInterval,
  PriceHistoryPoint,
  KeyHoldersPage,
  KeyTwap,
  KeyStats,
  KeyTradeLimits,
  AuctionBidEntry,
  KeyUniqueTraders
} from './course.market.types';


export const courseMarketMethods = {

	// Get bonding curve price history - GET /keys/:keyId/price-history
	async getPriceHistory(this: CourseServiceHost, 
		keyId: string,
		interval: PriceHistoryInterval
	): Promise<PriceHistoryPoint[]> {
		try {
			const response = await this.api.get<APIResponse<PriceHistoryPoint[]>>(
				`/keys/${keyId}/price-history`,
				{ params: { interval } }
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get key holders - GET /keys/:keyId/holders
	async getHoldersPage(this: CourseServiceHost, 
		keyId: string,
		cursor?: string | null
	): Promise<KeyHoldersPage> {
		try {
			const params: Record<string, string> = {};

			if (cursor) {
				params.cursor = cursor;
			}

			const response = await this.api.get<APIResponse<KeyHoldersPage>>(
				`/keys/${keyId}/holders`,
				{ params }
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get the time-weighted average price - GET /keys/:keyId/twap
	async getKeyTwap(this: CourseServiceHost, keyId: string, window = '24h'): Promise<KeyTwap> {
		try {
			const response = await this.api.get<APIResponse<KeyTwap>>(
				`/keys/${keyId}/twap`,
				{ params: { window } }
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get aggregated key stats - GET /keys/:keyId/stats
	async getKeyStats(this: CourseServiceHost, keyId: string): Promise<KeyStats> {
		try {
			const response = await this.api.get<APIResponse<KeyStats>>(
				`/keys/${keyId}/stats`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Get live pre-launch auction bid history for a key (#924).
	 * GET /keys/:keyId/auction/bids
	 */
	async getAuctionBids(this: CourseServiceHost, keyId: string): Promise<AuctionBidEntry[]> {
		try {
			const response = await this.api.get<APIResponse<AuctionBidEntry[]>>(
				`/keys/${keyId}/auction/bids`
			);

			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Per-swap trade size limits for a key (#1160).
	 * GET /keys/:keyId/trade-limits
	 */
	async getKeyTradeLimits(this: CourseServiceHost, keyId: string): Promise<KeyTradeLimits> {
		try {
			const response = await this.api.get<APIResponse<KeyTradeLimits>>(
				`/keys/${keyId}/trade-limits`
			);

			return response.data.data ?? { maxBuy: null, maxSell: null };
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Get the unique trader count - GET /keys/:keyId/unique-traders
	async getKeyUniqueTraders(this: CourseServiceHost, keyId: string): Promise<KeyUniqueTraders> {
		try {
			const response = await this.api.get<APIResponse<KeyUniqueTraders>>(
				`/keys/${keyId}/unique-traders`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	// Simulate buy - GET /keys/:keyId/simulate?quantity=N (#886, #887)
	async simulateBuy(this: CourseServiceHost, 
		keyId: string,
		quantity: number
	): Promise<Record<string, number>> {
		try {
			const response = await this.api.get<
				APIResponse<Record<string, number>>
			>(`/keys/${keyId}/simulate`, { params: { quantity } });

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},
};
