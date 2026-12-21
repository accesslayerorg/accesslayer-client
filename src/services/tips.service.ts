// src/services/tips.service.ts
import { BaseApiService, type APIResponse } from './api.service';

export interface TipLeaderboardEntry {
	rank: number;
	wallet: string;
	totalTipped: number;
	lastTipAt: string;
}

export interface RecentTip {
	id: string;
	wallet: string;
	amount: number;
	message?: string | null;
	createdAt: string;
	avatarUrl?: string | null;
}

export interface TipsLeaderboardResponse {
	leaderboard: TipLeaderboardEntry[];
}

export interface TipsRecentResponse {
	tips: RecentTip[];
}

export interface SendTipResult {
	txHash: string | null;
	amount: number;
	message: string | null;
}

export interface SendTipVariables {
	amount: number;
	message?: string | null;
}

class TipsService extends BaseApiService {
	async getTipsLeaderboard(creatorId: string): Promise<TipLeaderboardEntry[]> {
		try {
			const response = await this.api.get<APIResponse<TipsLeaderboardResponse>>(
				`/keys/${creatorId}/tips`,
				{ params: { leaderboard: 'true' } }
			);
			return response.data.data.leaderboard ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async getRecentTips(creatorId: string): Promise<RecentTip[]> {
		try {
			const response = await this.api.get<APIResponse<TipsRecentResponse>>(
				`/keys/${creatorId}/tips`,
				{ params: { recent: 'true' } }
			);
			return response.data.data.tips ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async sendTip(creatorId: string, variables: SendTipVariables): Promise<SendTipResult> {
		try {
			const response = await this.api.post<APIResponse<SendTipResult>>(
				`/keys/${creatorId}/tips`,
				variables
			);
			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const tipsService = new TipsService();
