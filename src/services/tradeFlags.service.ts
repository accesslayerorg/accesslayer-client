import { BaseApiService } from './api.service';
import type { FlagDecision, TradeFlagFilters, TradeFlagPage } from '../types/tradeFlags';

class TradeFlagsService extends BaseApiService {
	async fetchTradeFlags(filters: TradeFlagFilters, cursor?: string): Promise<TradeFlagPage> {
		const response = await this.api.get<TradeFlagPage>('/admin/trade-flags', {
			params: { ...filters, cursor, status: 'pending', limit: 20 },
		});
		return response.data;
	}

	async reviewTradeFlag(id: string, decision: FlagDecision, note: string): Promise<void> {
		await this.api.post(`/admin/trade-flags/${id}/review`, { decision, note });
	}
}

export const tradeFlagsService = new TradeFlagsService();

export const fetchTradeFlags = (filters: TradeFlagFilters, cursor?: string) =>
	tradeFlagsService.fetchTradeFlags(filters, cursor);

export const reviewTradeFlag = (id: string, decision: FlagDecision, note: string) =>
	tradeFlagsService.reviewTradeFlag(id, decision, note);
