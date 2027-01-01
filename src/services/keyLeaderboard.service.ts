import { BaseApiService, type APIResponse } from './api.service';
import {
	analyticsService,
	type LeaderboardMetric,
	type KeyLeaderboardEntry,
	type KeyLeaderboardCreator,
	type RawKeyLeaderboardEntry,
} from './analytics.service';

export type {
	LeaderboardMetric,
	KeyLeaderboardEntry,
	KeyLeaderboardCreator,
	RawKeyLeaderboardEntry,
};

export type KeyHolderLeaderboardTab = 'volume' | 'earnings' | 'holdings';

export interface KeyHolderLeaderboardEntry {
	id: string;
	rank: number;
	wallet: string;
	value: number;
}

type RawKeyHolderLeaderboardEntry = Record<string, unknown>;

type KeyHolderLeaderboardPayload =
	| RawKeyHolderLeaderboardEntry[]
	| {
			entries?: RawKeyHolderLeaderboardEntry[];
			leaderboard?: RawKeyHolderLeaderboardEntry[];
			holders?: RawKeyHolderLeaderboardEntry[];
			data?: RawKeyHolderLeaderboardEntry[];
	  };

const VALUE_KEYS: Record<KeyHolderLeaderboardTab, string[]> = {
	volume: ['value', 'metricValue', 'score', 'volume', 'volumeXlm', 'totalVolume'],
	earnings: [
		'value',
		'metricValue',
		'score',
		'earnings',
		'totalEarnings',
		'earningsXlm',
		'revenue',
	],
	holdings: [
		'value',
		'metricValue',
		'score',
		'holdings',
		'totalHoldings',
		'holding',
		'quantity',
		'keyCount',
		'balance',
	],
};

const WALLET_KEYS = ['wallet', 'walletAddress', 'address', 'holderAddress'];

function readString(entry: RawKeyHolderLeaderboardEntry, keys: string[]): string {
	for (const key of keys) {
		const value = entry[key];
		if (typeof value === 'string' && value.trim()) return value;
		if (typeof value === 'number' && Number.isFinite(value)) return String(value);
	}
	return '';
}

function readNumber(entry: RawKeyHolderLeaderboardEntry, keys: string[]): number | null {
	for (const key of keys) {
		const value = entry[key];
		const candidate =
			typeof value === 'string' ? Number(value.replace(/,/g, '')) : value;
		if (typeof candidate === 'number' && Number.isFinite(candidate)) {
			return candidate;
		}
	}
	return null;
}

function extractEntries(payload: KeyHolderLeaderboardPayload | undefined | null) {
	if (Array.isArray(payload)) return payload;
	if (!payload || typeof payload !== 'object') return [];
	const entries =
		payload.entries ?? payload.leaderboard ?? payload.holders ?? payload.data ?? [];
	return Array.isArray(entries) ? entries : [];
}

export function normalizeKeyHolderLeaderboardEntry(
	raw: RawKeyHolderLeaderboardEntry,
	index: number,
	tab: KeyHolderLeaderboardTab
): KeyHolderLeaderboardEntry {
	const wallet = readString(raw, WALLET_KEYS);
	const rank = readNumber(raw, ['rank', 'position']) ?? index + 1;
	const value = readNumber(raw, VALUE_KEYS[tab]) ?? 0;
	const id = readString(raw, ['id', 'holderId', 'walletId']) || `${rank}-${wallet}`;

	return { id, rank, wallet, value };
}

export class KeyLeaderboardService extends BaseApiService {
	async getKeyDiscoveryLeaderboard(
		metric: LeaderboardMetric = 'volume'
	): Promise<KeyLeaderboardEntry[]> {
		return analyticsService.getKeyDiscoveryLeaderboard(metric);
	}

	async getKeyHolderLeaderboard(
		keyId: string,
		tab: KeyHolderLeaderboardTab
	): Promise<KeyHolderLeaderboardEntry[]> {
		try {
			const response = await this.api.get<APIResponse<KeyHolderLeaderboardPayload>>(
				`/keys/${keyId}/leaderboard`,
				{ params: { tab } }
			);

			const entries = extractEntries(response.data.data);
			return entries
				.map((entry, index) => normalizeKeyHolderLeaderboardEntry(entry, index, tab))
				.sort((a, b) => a.rank - b.rank);
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const keyLeaderboardService = new KeyLeaderboardService();
export const keyHolderLeaderboardService = keyLeaderboardService;
