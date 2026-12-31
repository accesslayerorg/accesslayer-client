import axios from 'axios';

export type PriceHistoryRange = '1H' | '24H' | '7D' | '30D' | 'All';

export const PRICE_HISTORY_RANGES: readonly PriceHistoryRange[] = [
	'1H',
	'24H',
	'7D',
	'30D',
	'All',
];

export interface PriceHistoryPoint {
	timestamp: string;
	open: number;
	high: number;
	low: number;
	close: number;
	volume: number;
	twap: number;
}

export interface KeyPriceHistoryResponse {
	keyId: string;
	range: PriceHistoryRange;
	points: PriceHistoryPoint[];
}

export async function fetchKeyPriceHistory(
	keyId: string,
	range: PriceHistoryRange,
	signal?: AbortSignal
): Promise<KeyPriceHistoryResponse> {
	const response = await axios.get<KeyPriceHistoryResponse>(
		`/keys/${encodeURIComponent(keyId)}/price-history`,
		{
			params: { range, twap: true },
			signal,
		}
	);
	return response.data;
}
