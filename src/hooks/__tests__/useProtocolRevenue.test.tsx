import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import {
	useStakerProtocolRevenue,
	useClaimableRevenue,
	useClaimHistory,
} from '@/hooks/useProtocolRevenue';
import { useWalletHoldings } from '@/hooks/useWallet';
import { fetchProtocolRevenuePage } from '@/services/stakerRevenue.service';
import { safeLocalStorage } from '@/lib/storage';

vi.mock('@/services/stakerRevenue.service', () => ({
	fetchProtocolRevenuePage: vi.fn(),
}));

vi.mock('@/hooks/useWallet', () => ({
	useWalletHoldings: vi.fn(),
}));

vi.mock('@/lib/storage', () => ({
	safeLocalStorage: {
		getItem: vi.fn(),
		setItem: vi.fn(),
	},
	STORAGE_KEYS: {
		claimHistory: (address: string) => `accesslayer:claim_history:${address}`,
	},
}));

const mockFetchProtocolRevenuePage = vi.mocked(fetchProtocolRevenuePage);
const mockUseWalletHoldings = vi.mocked(useWalletHoldings);
const mockLocalStorage = vi.mocked(safeLocalStorage);

describe('useStakerProtocolRevenue', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockFetchProtocolRevenuePage.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('fetches protocol revenue with cursor pagination', async () => {
		const mockPage = {
			items: [
				{ creatorId: 'creator1', amount: 100 },
				{ creatorId: 'creator2', amount: 50 },
			],
			nextCursor: 'cursor123',
		};

		mockFetchProtocolRevenuePage.mockResolvedValue(mockPage);

		const { result } = renderHook(
			() => useStakerProtocolRevenue('wallet123'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data?.pages).toHaveLength(1);
		expect(result.current.data?.pages[0].items).toHaveLength(2);
	});

	it('handles empty revenue page', async () => {
		mockFetchProtocolRevenuePage.mockResolvedValue({
			items: [],
			nextCursor: undefined,
		});

		const { result } = renderHook(
			() => useStakerProtocolRevenue('wallet123'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data?.pages[0].items).toHaveLength(0);
	});

	it('fetches next page with cursor', async () => {
		mockFetchProtocolRevenuePage
			.mockResolvedValueOnce({
				items: [{ creatorId: 'creator1', amount: 100 }],
				nextCursor: 'cursor123',
			})
			.mockResolvedValueOnce({
				items: [{ creatorId: 'creator2', amount: 50 }],
				nextCursor: undefined,
			});

		const { result } = renderHook(
			() => useStakerProtocolRevenue('wallet123'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isPending);

		expect(result.current.data?.pages).toHaveLength(1);

		result.current.fetchNextPage();

		await waitFor(() => !result.current.isFetchingNextPage);
		await waitFor(() => expect(result.current.isPending).toBe(false));

		expect(result.current.data?.pages).toHaveLength(1);

		await result.current.fetchNextPage();

		await waitFor(() =>
			expect(result.current.isFetchingNextPage).toBe(false)
		);

		expect(result.current.data?.pages).toHaveLength(2);
		expect(mockFetchProtocolRevenuePage).toHaveBeenCalledWith(
			'wallet123',
			'cursor123'
		);
	});

	it('disables query when wallet is undefined', () => {
		mockFetchProtocolRevenuePage.mockResolvedValue({
			items: [],
			nextCursor: undefined,
		});

		const { result } = renderHook(() => useStakerProtocolRevenue(undefined), {
			wrapper,
		});

		expect(result.current.isLoading).toBe(false);
		expect(mockFetchProtocolRevenuePage).not.toHaveBeenCalled();
	});

	it('handles fetch errors', async () => {
		mockFetchProtocolRevenuePage.mockRejectedValue(new Error('Network error'));

		const { result } = renderHook(
			() => useStakerProtocolRevenue('wallet123'),
			{ wrapper }
		);

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error).toBeDefined();
	});
});

describe('useClaimableRevenue', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockUseWalletHoldings.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('returns claimable amounts from wallet holdings', () => {
		mockUseWalletHoldings.mockReturnValue({
			data: [
				{
					keyId: 'creator1',
					name: 'Creator 1',
					quantity: 10,
					unclaimedDividend: 50,
				} as never,
				},
				{
					keyId: 'creator2',
					name: 'Creator 2',
					quantity: 5,
					unclaimedDividend: 25,
				} as never,
				},
			],
			isLoading: false,
			isError: false,
			error: null,
		} as never);
		} as unknown as ReturnType<typeof useWalletHoldings>);

		const { result } = renderHook(
			() => useClaimableRevenue('wallet123'),
			{ wrapper }
		);

		expect(result.current.claimableByPosition).toHaveLength(2);
		expect(result.current.claimableByPosition[0].claimable).toBe(50);
		expect(result.current.claimableByPosition[1].claimable).toBe(25);
		expect(result.current.totalClaimable).toBe(75);
	});

	it('handles zero unclaimed dividends', () => {
		mockUseWalletHoldings.mockReturnValue({
			data: [
				{
					keyId: 'creator1',
					name: 'Creator 1',
					quantity: 10,
					unclaimedDividend: 0,
				} as never,
				},
			],
			isLoading: false,
			isError: false,
			error: null,
		} as never);
		} as unknown as ReturnType<typeof useWalletHoldings>);

		const { result } = renderHook(
			() => useClaimableRevenue('wallet123'),
			{ wrapper }
		);

		expect(result.current.claimableByPosition[0].claimable).toBe(0);
		expect(result.current.totalClaimable).toBe(0);
	});

	it('treats undefined unclaimed dividend as 0', () => {
		mockUseWalletHoldings.mockReturnValue({
			data: [
				{
					keyId: 'creator1',
					name: 'Creator 1',
					quantity: 10,
					unclaimedDividend: undefined,
				} as never,
				},
			],
			isLoading: false,
			isError: false,
			error: null,
		} as never);
		} as unknown as ReturnType<typeof useWalletHoldings>);

		const { result } = renderHook(
			() => useClaimableRevenue('wallet123'),
			{ wrapper }
		);

		expect(result.current.claimableByPosition[0].claimable).toBe(0);
	});

	it('handles empty holdings', () => {
		mockUseWalletHoldings.mockReturnValue({
			data: [],
			isLoading: false,
			isError: false,
			error: null,
		} as never);
		} as unknown as ReturnType<typeof useWalletHoldings>);

		const { result } = renderHook(
			() => useClaimableRevenue('wallet123'),
			{ wrapper }
		);

		expect(result.current.positions).toHaveLength(0);
		expect(result.current.totalClaimable).toBe(0);
	});

	it('propagates holdings query state', () => {
		mockUseWalletHoldings.mockReturnValue({
			data: undefined,
			isLoading: true,
			isError: false,
			error: null,
		} as never);
		} as unknown as ReturnType<typeof useWalletHoldings>);

		const { result } = renderHook(
			() => useClaimableRevenue('wallet123'),
			{ wrapper }
		);

		expect(result.current.isLoading).toBe(true);
	});
});

describe('useClaimHistory', () => {
	beforeEach(() => {
		mockLocalStorage.getItem.mockReset();
		mockLocalStorage.setItem.mockReset();
		vi.clearAllMocks();
	});

	it('loads claim history from localStorage on mount', () => {
		const history = [
			{
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now() - 86400000,
				id: 'claim1',
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now() - 86400000,
				transactionHash: 'hash1',
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(history));

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		expect(result.current.history).toHaveLength(1);
		expect(result.current.history[0].creatorId).toBe('creator1');
	});

	it('returns empty array when no history exists', () => {
		mockLocalStorage.getItem.mockReturnValue(null);

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		expect(result.current.history).toEqual([]);
	});

	it('appends new claim records to history', () => {
		const existing = [
			{
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now() - 86400000,
				id: 'claim1',
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now() - 86400000,
				transactionHash: 'hash1',
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(existing));

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		const newRecords = [
			{
				creatorId: 'creator2',
				amount: 50,
				timestamp: Date.now(),
			},
		];

		result.current.appendHistory(newRecords);
				id: 'claim2',
				creatorId: 'creator2',
				amount: 50,
				timestamp: Date.now(),
				transactionHash: 'hash2',
			},
		];

		act(() => {
			result.current.appendHistory(newRecords);
		});

		expect(result.current.history).toHaveLength(2);
		// Newest first
		expect(result.current.history[0].creatorId).toBe('creator2');
		expect(result.current.history[1].creatorId).toBe('creator1');
	});

	it('sorts history by timestamp descending', () => {
		const now = Date.now();
		const history = [
			{
				creatorId: 'creator1',
				amount: 100,
				timestamp: now - 1000,
			},
			{
				creatorId: 'creator2',
				amount: 50,
				timestamp: now,
				id: 'claim1',
				creatorId: 'creator1',
				amount: 100,
				timestamp: now - 1000,
				transactionHash: 'hash1',
			},
			{
				id: 'claim2',
				creatorId: 'creator2',
				amount: 50,
				timestamp: now,
				transactionHash: 'hash2',
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(history));

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		expect(result.current.history[0].timestamp).toBeGreaterThan(
			result.current.history[1].timestamp
		);
	});

	it('persists appended records to localStorage', () => {
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		const newRecords = [
			{
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now(),
			},
		];

		result.current.appendHistory(newRecords);
				id: 'claim1',
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now(),
				transactionHash: 'hash1',
			},
		];

		act(() => {
			result.current.appendHistory(newRecords);
		});

		expect(mockLocalStorage.setItem).toHaveBeenCalled();
		const [key, value] = mockLocalStorage.setItem.mock.calls[0];
		expect(key).toContain('claim_history');
		expect(JSON.parse(value as string)).toHaveLength(1);
	});

	it('ignores empty append', () => {
		const history = [
			{
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now(),
				id: 'claim1',
				creatorId: 'creator1',
				amount: 100,
				timestamp: Date.now(),
				transactionHash: 'hash1',
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(history));

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		result.current.appendHistory([]);

		expect(result.current.history).toHaveLength(1);
		// setItem only called for initial load, not for empty append
		expect(mockLocalStorage.setItem).not.toHaveBeenCalled();
	});

	it('reloads history when address changes', () => {
		mockLocalStorage.getItem.mockReturnValue(
			JSON.stringify([
				{ creatorId: 'creator1', amount: 100, timestamp: Date.now() },
				{
					id: 'claim1',
					creatorId: 'creator1',
					amount: 100,
					timestamp: Date.now(),
					transactionHash: 'hash1',
				},
			])
		);

		const { result, rerender } = renderHook(
			({ address }) => useClaimHistory(address),
			{
				initialProps: { address: 'wallet1' },
			}
		);

		expect(result.current.history).toHaveLength(1);

		mockLocalStorage.getItem.mockReturnValue('[]');

		rerender({ address: 'wallet2' });

		expect(result.current.history).toEqual([]);
	});

	it('handles malformed localStorage data', () => {
		mockLocalStorage.getItem.mockReturnValue('invalid json');

		const { result } = renderHook(() => useClaimHistory('wallet123'));

		expect(result.current.history).toEqual([]);
	});
});
