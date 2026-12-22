import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError, BaseApiService } from '../api.service';
import { courseMarketMethods } from '../course/course.market.methods';

class TestCourseMarketService extends BaseApiService {
	PROFILE_CACHE_TTL = 30000;
}
Object.assign(TestCourseMarketService.prototype, courseMarketMethods);
const service = new TestCourseMarketService() as TestCourseMarketService &
	typeof courseMarketMethods;

const WALLET = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

beforeEach(() => {
	mockGet.mockReset();
});

describe('courseMarketMethods price and stats reads', () => {
	it('fetches price history with the requested interval', async () => {
		const points = [
			{ timestamp: '2026-12-21T10:00:00.000Z', price: 24_000_000 },
			{ timestamp: '2026-12-22T10:00:00.000Z', price: 25_000_000 },
		];
		mockGet.mockResolvedValueOnce(ok(points));

		await expect(service.getPriceHistory('key-1', '24h')).resolves.toEqual(points);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/price-history', {
			params: { interval: '24h' },
		});
	});

	it('throws when price history fails to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'History indexer down'));

		await expect(service.getPriceHistory('key-1', '7d')).rejects.toMatchObject({
			name: 'ApiError',
			status: 503,
			message: 'History indexer down',
		});
	});

	it('loads the 24h TWAP and aggregated key stats', async () => {
		const twap = { priceStroops: 24_750_000, window: '24h' };
		const stats = {
			supply: 1000,
			holderCount: 128,
			volume24h: 45_000_000,
			totalVolume: 1_250_000_000,
			twap1h: 24_600_000,
			twap24h: 24_750_000,
		};
		mockGet
			.mockResolvedValueOnce(ok(twap))
			.mockResolvedValueOnce(ok(stats));

		await expect(service.getKeyTwap('key-1')).resolves.toEqual(twap);
		await expect(service.getKeyStats('key-1')).resolves.toEqual(stats);
		expect(mockGet).toHaveBeenNthCalledWith(1, '/keys/key-1/twap', {
			params: { window: '24h' },
		});
		expect(mockGet).toHaveBeenNthCalledWith(2, '/keys/key-1/stats');
	});

	it('passes a custom TWAP window', async () => {
		mockGet.mockResolvedValueOnce(ok({ priceStroops: 24_300_000, window: '7d' }));

		await service.getKeyTwap('key-1', '7d');

		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/twap', {
			params: { window: '7d' },
		});
	});

	it('loads unique trader counts and errors cleanly', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ uniqueTraders: 415, uniqueTraders24hAgo: 398 })
		);

		await expect(service.getKeyUniqueTraders('key-1')).resolves.toEqual({
			uniqueTraders: 415,
			uniqueTraders24hAgo: 398,
		});
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/unique-traders');

		mockGet.mockRejectedValueOnce(axiosError(404, 'Key not found'));
		await expect(service.getKeyUniqueTraders('missing')).rejects.toBeInstanceOf(
			ApiError
		);
	});
});

describe('courseMarketMethods holders and trade limits', () => {
	const PORTFOLIO = {
		holders: [
			{
				id: 'holder-1',
				displayName: 'Ada',
				walletAddress: WALLET,
				keyCount: 12,
				stakedQuantity: 4,
			},
		],
		nextCursor: 'cursor-2',
	};

	it('loads the first holders page without a cursor param', async () => {
		mockGet.mockResolvedValueOnce(ok(PORTFOLIO));

		await expect(service.getHoldersPage('key-1')).resolves.toEqual(PORTFOLIO);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/holders', { params: {} });
	});

	it('passes a cursor and omits a null cursor', async () => {
		mockGet
			.mockResolvedValueOnce(ok({ holders: [], nextCursor: null }))
			.mockResolvedValueOnce(ok({ holders: [], nextCursor: null }));

		await service.getHoldersPage('key-1', 'cursor-2');
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/holders', {
			params: { cursor: 'cursor-2' },
		});

		await service.getHoldersPage('key-1', null);
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/holders', {
			params: {},
		});
	});

	it('throws when the holders page fails to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Holders query failed'));

		await expect(service.getHoldersPage('key-1')).rejects.toMatchObject({
			status: 500,
		});
	});

	it('loads and defaults per-swap trade limits', async () => {
		mockGet
			.mockResolvedValueOnce(ok({ maxBuy: 25, maxSell: 10 }))
			.mockResolvedValueOnce(ok(null));

		await expect(service.getKeyTradeLimits('key-1')).resolves.toEqual({
			maxBuy: 25,
			maxSell: 10,
		});
		await expect(service.getKeyTradeLimits('key-1')).resolves.toEqual({
			maxBuy: null,
			maxSell: null,
		});
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/trade-limits');
	});

	it('throws when trade limits fail to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(502, 'Limits unavailable'));

		await expect(service.getKeyTradeLimits('key-1')).rejects.toMatchObject({
			status: 502,
		});
	});
});

describe('courseMarketMethods auction and simulation', () => {
	it('loads auction bids and treats a null payload as empty', async () => {
		const bids = [
			{
				id: 'bid-1',
				bidderAddress: WALLET,
				bidderName: 'Ada',
				amount: 150.5,
				placedAt: '2026-12-21T11:00:00.000Z',
			},
		];
		mockGet
			.mockResolvedValueOnce(ok(bids))
			.mockResolvedValueOnce(ok(null));

		await expect(service.getAuctionBids('key-1')).resolves.toEqual(bids);
		await expect(service.getAuctionBids('key-1')).resolves.toEqual([]);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/auction/bids');
	});

	it('throws when auction bids fail to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(404, 'Auction not found'));

		await expect(service.getAuctionBids('key-1')).rejects.toMatchObject({
			status: 404,
		});
	});

	it('simulates a buy with the requested quantity', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ totalCostStroops: 50_250_000, averagePriceStroops: 25_125_000 })
		);

		await expect(service.simulateBuy('key-1', 2)).resolves.toEqual({
			totalCostStroops: 50_250_000,
			averagePriceStroops: 25_125_000,
		});
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/simulate', {
			params: { quantity: 2 },
		});
	});

	it('throws when the buy simulation fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(400, 'Quantity exceeds cap'));

		await expect(service.simulateBuy('key-1', 500)).rejects.toMatchObject({
			status: 400,
			message: 'Quantity exceeds cap',
		});
	});
});
