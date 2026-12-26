import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import {
	useHistoricalPrices,
	useXlmPrices,
	useKeyCreatedDate,
	useBacktestComputation,
} from '@/hooks/useBacktest';
import {
	fetchHistoricalPrices,
	fetchXlmPrices,
	fetchKeyExistenceDate,
	calculateBacktest,
} from '@/services/backtest.service';
import { queryKeys } from '@/lib/queryKeys';
import type { HistoricalPrice, BacktestParams, BacktestResult } from '@/types/backtest.types';

vi.mock('@/services/backtest.service', () => ({
	fetchHistoricalPrices: vi.fn(),
	fetchXlmPrices: vi.fn(),
	fetchKeyExistenceDate: vi.fn(),
	calculateBacktest: vi.fn(),
}));

const mockFetchHistoricalPrices = vi.mocked(fetchHistoricalPrices);
const mockFetchXlmPrices = vi.mocked(fetchXlmPrices);
const mockFetchKeyExistenceDate = vi.mocked(fetchKeyExistenceDate);
const mockCalculateBacktest = vi.mocked(calculateBacktest);

describe('useHistoricalPrices', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockFetchHistoricalPrices.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const mockHistoricalPrices: HistoricalPrice[] = [
		{ date: '2024-01-01', price: 100 },
		{ date: '2024-01-02', price: 102 },
		{ date: '2024-01-03', price: 101 },
		{ date: '2024-01-04', price: 105 },
		{ date: '2024-01-05', price: 103 },
	];

	it('fetches historical prices for key within date range', async () => {
		mockFetchHistoricalPrices.mockResolvedValue(mockHistoricalPrices);

		const { result } = renderHook(
			() =>
				useHistoricalPrices('creator1', {
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data).toEqual(mockHistoricalPrices);
		expect(mockFetchHistoricalPrices).toHaveBeenCalledWith('creator1', {
			start: '2024-01-01',
			end: '2024-01-05',
		});
	});

	it('disables query when keyId is missing', () => {
		mockFetchHistoricalPrices.mockResolvedValue(mockHistoricalPrices);

		const { result } = renderHook(
			() =>
				useHistoricalPrices('', {
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		expect(result.current.isPending).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchHistoricalPrices).not.toHaveBeenCalled();
	});

	it('disables query when start date is missing', () => {
		mockFetchHistoricalPrices.mockResolvedValue(mockHistoricalPrices);

		const { result } = renderHook(
			() =>
				useHistoricalPrices('creator1', {
					start: '',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		expect(result.current.isPending).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchHistoricalPrices).not.toHaveBeenCalled();
	});

	it('disables query when end date is missing', () => {
		mockFetchHistoricalPrices.mockResolvedValue(mockHistoricalPrices);

		const { result } = renderHook(
			() =>
				useHistoricalPrices('creator1', {
					start: '2024-01-01',
					end: '',
				}),
			{ wrapper }
		);

		expect(result.current.isPending).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchHistoricalPrices).not.toHaveBeenCalled();
	});

	it('handles empty price data', async () => {
		mockFetchHistoricalPrices.mockResolvedValue([]);

		const { result } = renderHook(
			() =>
				useHistoricalPrices('creator1', {
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data).toEqual([]);
	});

	it('handles fetch errors', async () => {
		mockFetchHistoricalPrices.mockRejectedValue(new Error('Network error'));

		const { result } = renderHook(
			() =>
				useHistoricalPrices('creator1', {
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toBeDefined();
	});
});

describe('useXlmPrices', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockFetchXlmPrices.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const mockXlmPrices: HistoricalPrice[] = [
		{ date: '2024-01-01', price: 0.12 },
		{ date: '2024-01-02', price: 0.125 },
		{ date: '2024-01-03', price: 0.123 },
		{ date: '2024-01-04', price: 0.128 },
		{ date: '2024-01-05', price: 0.126 },
	];

	it('fetches XLM prices for date range', async () => {
		mockFetchXlmPrices.mockResolvedValue(mockXlmPrices);

		const { result } = renderHook(
			() =>
				useXlmPrices({
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data).toEqual(mockXlmPrices);
		expect(mockFetchXlmPrices).toHaveBeenCalledWith({
			start: '2024-01-01',
			end: '2024-01-05',
		});
	});

	it('disables query when start date is missing', () => {
		mockFetchXlmPrices.mockResolvedValue(mockXlmPrices);

		const { result } = renderHook(
			() =>
				useXlmPrices({
					start: '',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		expect(result.current.isPending).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchXlmPrices).not.toHaveBeenCalled();
	});

	it('handles empty XLM price data', async () => {
		mockFetchXlmPrices.mockResolvedValue([]);

		const { result } = renderHook(
			() =>
				useXlmPrices({
					start: '2024-01-01',
					end: '2024-01-05',
				}),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data).toEqual([]);
	});
});

describe('useKeyCreatedDate', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockFetchKeyExistenceDate.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('fetches key creation date', async () => {
		mockFetchKeyExistenceDate.mockResolvedValue('2023-06-15');

		const { result } = renderHook(
			() => useKeyCreatedDate('creator1'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data).toBe('2023-06-15');
	});

	it('disables query when keyId is missing', () => {
		mockFetchKeyExistenceDate.mockResolvedValue('2023-06-15');

		const { result } = renderHook(
			() => useKeyCreatedDate(''),
			{ wrapper }
		);

		expect(result.current.isPending).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchKeyExistenceDate).not.toHaveBeenCalled();
	});

	it('configures staleTime to Infinity (never changes)', async () => {
		mockFetchKeyExistenceDate.mockResolvedValue('2023-06-15');

		const { result } = renderHook(
			() => useKeyCreatedDate('creator1'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);

		const query = queryClient
			.getQueryCache()
			.find({ queryKey: ['backtest', 'keyCreatedDate', 'creator1'] });
		await waitFor(() => expect(result.current.isPending).toBe(false));

		const query = queryClient
			.getQueryCache()
			.find({ queryKey: queryKeys.backtest.keyCreatedDate('creator1') });
		expect(query?.options.staleTime).toBe(Infinity);
	});

	it('handles fetch errors', async () => {
		mockFetchKeyExistenceDate.mockRejectedValue(new Error('Not found'));

		const { result } = renderHook(
			() => useKeyCreatedDate('creator1'),
			{ wrapper }
		);

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toBeDefined();
	});
});

describe('useBacktestComputation', () => {
	beforeEach(() => {
		mockCalculateBacktest.mockReset();
	});

	const mockKeyPrices: HistoricalPrice[] = [
		{ date: '2024-01-01', price: 100 },
		{ date: '2024-01-02', price: 105 },
		{ date: '2024-01-03', price: 103 },
	];

	const mockXlmPrices: HistoricalPrice[] = [
		{ date: '2024-01-01', price: 0.12 },
		{ date: '2024-01-02', price: 0.125 },
		{ date: '2024-01-03', price: 0.123 },
	];

	const mockParams: BacktestParams = {
		keyId: 'creator1',
		initialXlmInvestment: 1000,
		startDate: '2024-01-01',
		endDate: '2024-01-03',
	};

	const mockResult: BacktestResult = {
		keyPnL: 150,
		xlmPnL: 25,
		keyReturn: 0.15,
		xlmReturn: 0.025,
		outperformance: 0.125,
	};

	it('computes backtest with valid data', () => {
		mockCalculateBacktest.mockReturnValue(mockResult);

		const result = useBacktestComputation(
			mockKeyPrices,
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toEqual(mockResult);
		expect(mockCalculateBacktest).toHaveBeenCalledWith(
			mockKeyPrices,
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);
	});

	it('returns null when key prices are missing', () => {
		const result = useBacktestComputation(
			undefined,
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
		expect(mockCalculateBacktest).not.toHaveBeenCalled();
	});

	it('returns null when XLM prices are missing', () => {
		const result = useBacktestComputation(
			mockKeyPrices,
			undefined,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});

	it('returns null when key prices array is empty', () => {
		const result = useBacktestComputation(
			[],
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});

	it('returns null when XLM prices array is empty', () => {
		const result = useBacktestComputation(
			mockKeyPrices,
			[],
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});

	it('returns null when keyId is missing from params', () => {
		const paramsNoKeyId = { ...mockParams, keyId: undefined };

		const result = useBacktestComputation(
			mockKeyPrices,
			mockXlmPrices,
			paramsNoKeyId as never,
			paramsNoKeyId as unknown as BacktestParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});

	it('returns null when calculation throws an error', () => {
		mockCalculateBacktest.mockImplementation(() => {
			throw new Error('Calculation failed');
		});

		const result = useBacktestComputation(
			mockKeyPrices,
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});

	it('handles insufficient data gracefully', () => {
		mockCalculateBacktest.mockImplementation(() => {
			throw new Error('Not enough data points');
		});

		const result = useBacktestComputation(
			[{ date: '2024-01-01', price: 100 }], // Only 1 data point
			mockXlmPrices,
			mockParams,
			{ protocolFee: 0.02, creatorFee: 0.05 }
		);

		expect(result).toBeNull();
	});
});
