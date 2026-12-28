import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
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

import { fetchHistoricalPrices, calculateBacktest } from '../backtest.service';
import { keyRatingService } from '../keyRating.service';
import { fetchCollections, fetchCollectionDetail } from '../collection.service';
import { paymentScheduleService } from '../paymentSchedule.service';
import { balanceHistoryService } from '../balanceHistory.service';
import {
	getLaunchOrderSecret,
	saveLaunchOrderSecret,
} from '../launchOrderSecret.service';
import { secondaryPricesService } from '../secondaryPrices.service';
import { ApiError } from '../api.service';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { message } },
		message,
	};
}

describe('issue 1600 API services', () => {
	beforeEach(() => {
		mockGet.mockReset();
		mockPost.mockReset();
	});

	it('fetches historical prices and rejects empty backtests', async () => {
		mockGet.mockResolvedValueOnce({ data: [{ timestamp: 1, price: 2 }] });
		await expect(
			fetchHistoricalPrices('k1', { start: '2024-01-01', end: '2024-01-31' })
		).resolves.toEqual([{ timestamp: 1, price: 2 }]);
		expect(mockGet).toHaveBeenCalledWith('/analytics/historical-prices/k1', {
			params: { start: '2024-01-01', end: '2024-01-31' },
		});

		expect(() =>
			calculateBacktest([], [], { keyId: 'k1', amountSpent: 10, startDate: '2024-01-01' }, {
				protocolFee: 0.01,
				creatorFee: 0.01,
			})
		).toThrow(/Price data/);
	});

	it('normalizes rating pages and rejects failed submits', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				ratings: [{ walletAddress: 'GW', rating: 5, review: 'great' }],
				nextCursor: null,
			})
		);
		const page = await keyRatingService.getRatingsPage('k1');
		expect(page.ratings[0]?.rating).toBe(5);
		expect(mockGet).toHaveBeenCalledWith('/keys/k1/ratings', { params: {} });

		mockPost.mockRejectedValueOnce(axiosError(400, 'already rated'));
		await expect(
			keyRatingService.submitRating({
				keyId: 'k1',
				walletAddress: 'GW',
				rating: 4,
			})
		).rejects.toBeInstanceOf(ApiError);
	});

	it('loads collections and surfaces missing collection errors', async () => {
		mockGet.mockResolvedValueOnce({ data: [] });
		await expect(fetchCollections()).resolves.toEqual([]);
		expect(mockGet).toHaveBeenCalledWith('/collections', { params: { published: true } });

		mockGet.mockRejectedValueOnce(new Error('missing'));
		await expect(fetchCollectionDetail('nope')).rejects.toThrow('missing');
	});

	it('normalizes payment schedules and empty payloads', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				instalments: [{ number: 1, dueDate: '2024-02-01', amount: 10, status: 'paid' }],
			})
		);
		await expect(paymentScheduleService.getPaymentSchedule('k1')).resolves.toMatchObject({
			paidAmount: 10,
			totalAmount: 10,
		});

		mockGet.mockResolvedValueOnce(ok({}));
		await expect(paymentScheduleService.getPaymentSchedule('k1')).resolves.toEqual({
			instalments: [],
			paidAmount: 0,
			totalAmount: 0,
		});
	});

	it('returns checkpoints and surfaces indexer errors without inventing data', async () => {
		await expect(balanceHistoryService.getBalanceCheckpoints('')).resolves.toEqual([]);

		mockGet.mockResolvedValueOnce(ok([{ id: 'cp-1' }]));
		await expect(balanceHistoryService.getBalanceCheckpoints('GW', 'k1')).resolves.toEqual([
			{ id: 'cp-1' },
		]);

		mockGet.mockRejectedValueOnce(new Error('offline'));
		await expect(
			balanceHistoryService.getBalanceCheckpoints('GW')
		).rejects.toMatchObject({ message: 'offline', status: 500 });
	});

	it('normalizes secondary prices and sorts by timestamp', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				prices: [
					{ timestamp: 2_000, price: 2, volume: 1 },
					{ createdAt: 1, pricePerFraction: 1, quantity: 3 },
				],
			})
		);
		const points = await secondaryPricesService.getSecondaryPrices('k1', '30d');
		expect(points.map(point => point.price)).toEqual([1, 2]);
		expect(mockGet).toHaveBeenCalledWith('/keys/k1/secondary_prices', {
			params: { range: '30d' },
		});
	});
});

describe('launchOrderSecret.service', () => {
	it('rejects when IndexedDB is unavailable', async () => {
		const original = globalThis.indexedDB;
		Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true });
		await expect(getLaunchOrderSecret('k1', 'GW')).rejects.toThrow(/storage is unavailable/);
		await expect(
			saveLaunchOrderSecret({
				keyId: 'k1',
				walletAddress: 'GW',
				amount: '1',
				salt: 's',
				commitmentHash: 'c',
			})
		).rejects.toThrow(/storage is unavailable/);
		Object.defineProperty(globalThis, 'indexedDB', { value: original, configurable: true });
	});
});
