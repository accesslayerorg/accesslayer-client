import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useTransactionHistory, type UseTransactionHistoryOptions } from '@/hooks/useTransactionHistory';
import type { WalletTransaction, WalletTransactionPage } from '@/services/transactionHistory.service';
import type { TransactionTypeFilter } from '@/utils/transactionHistory.utils';

describe('useTransactionHistory', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	const now = Date.now();
	const baseRange = { from: now - 86400000, to: now };

	const mockTransactions: WalletTransaction[] = [
		{
			id: 'tx1',
			hash: 'hash1',
			timestamp: now - 3600000,
			type: 'sell',
			keyId: 'creator1',
			amount: 100,
			price: 50,
		} as WalletTransaction,
		{
			id: 'tx2',
			hash: 'hash2',
			timestamp: now - 7200000,
			type: 'buy',
			keyId: 'creator2',
			amount: 50,
			price: 75,
		} as WalletTransaction,
	];

	const mockFirstPage: WalletTransactionPage = {
		items: mockTransactions,
		nextCursor: 'cursor123',
	};

	const mockSecondPage: WalletTransactionPage = {
		items: [
			{
				id: 'tx3',
				hash: 'hash3',
				timestamp: now - 10000,
				type: 'buy',
				keyId: 'creator3',
				amount: 25,
				price: 100,
			} as WalletTransaction,
		],
		nextCursor: undefined,
	};

	it('fetches first page of transactions', async () => {
		const mockFetch = vi.fn().mockResolvedValue(mockFirstPage);

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		expect(result.current.status).toBe('loading');

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.transactions).toHaveLength(2);
		expect(result.current.hasMore).toBe(true);
		expect(result.current.status).toBe('ready');
	});

	it('returns idle status when no address', () => {
		const mockFetch = vi.fn();

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: undefined,
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		expect(result.current.status).toBe('idle');
		expect(result.current.transactions).toHaveLength(0);
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it('returns idle status when no range', () => {
		const mockFetch = vi.fn();

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: null,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		expect(result.current.status).toBe('idle');
		expect(result.current.transactions).toHaveLength(0);
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it('handles fetch error', async () => {
		const mockFetch = vi.fn().mockRejectedValue(new Error('Network error'));

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('error'));

		expect(result.current.status).toBe('error');
		expect(result.current.transactions).toHaveLength(0);
	});

	it('resets transactions on address change', async () => {
		const mockFetch = vi
			.fn()
			.mockResolvedValueOnce(mockFirstPage)
			.mockResolvedValueOnce({
				items: [
					{
						id: 'tx4',
						type: 'sell',
						keyId: 'creator4',
					} as WalletTransaction,
				],
				nextCursor: undefined,
			});

		const { result, rerender } = renderHook(
			({ address }) =>
				useTransactionHistory({
					address,
					filter: 'all',
					range: baseRange,
					fetchPage: mockFetch,
				}),
			{ initialProps: { address: 'wallet1' } }
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.transactions).toHaveLength(2);

		rerender({ address: 'wallet2' });

		await waitFor(() =>
			expect(result.current.transactions[0].keyId).toBe('creator4')
		);

		expect(result.current.transactions).toHaveLength(1);
	});

	it('resets transactions on filter change', async () => {
		const mockFetch = vi.fn();
		mockFetch.mockResolvedValueOnce(mockFirstPage);
		mockFetch.mockResolvedValueOnce({
			items: [mockTransactions[0]], // Only sells
			nextCursor: undefined,
		});

		const { result, rerender } = renderHook(
			({ filter }: { filter: TransactionTypeFilter }) =>
				useTransactionHistory({
					address: 'wallet123',
					filter,
					range: baseRange,
					fetchPage: mockFetch,
				}),
			{ initialProps: { filter: 'all' as never } }
			{ initialProps: { filter: 'all' as TransactionTypeFilter } }
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));
		expect(result.current.transactions).toHaveLength(2);

		rerender({ filter: 'sell' as never });
		rerender({ filter: 'sells' });

		await waitFor(() =>
			expect(result.current.transactions).toHaveLength(1)
		);

		expect(result.current.transactions).toHaveLength(1);
	});

	it('resets transactions on date range change', async () => {
		const mockFetch = vi
			.fn()
			.mockResolvedValueOnce(mockFirstPage)
			.mockResolvedValueOnce({
				items: [mockTransactions[0]],
				nextCursor: undefined,
			});

		const { result, rerender } = renderHook(
			({ range }) =>
				useTransactionHistory({
					address: 'wallet123',
					filter: 'all',
					range,
					fetchPage: mockFetch,
				}),
			{
				initialProps: {
					range: baseRange,
				},
			}
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		rerender({
			range: { from: now - 172800000, to: now },
		});

		await waitFor(() =>
			expect(result.current.transactions).toHaveLength(1)
		);

		expect(mockFetch).toHaveBeenCalledTimes(2);
	});

	it('loads next page with cursor', async () => {
		const mockFetch = vi
			.fn()
			.mockResolvedValueOnce(mockFirstPage)
			.mockResolvedValueOnce(mockSecondPage);

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.transactions).toHaveLength(2);

		act(() => {
			result.current.loadMore();
		});

		await waitFor(() =>
			expect(result.current.isLoadingMore).toBe(false)
		);

		expect(result.current.transactions).toHaveLength(3);
		expect(mockFetch).toHaveBeenCalledWith(
			expect.objectContaining({
				cursor: 'cursor123',
			})
		);
	});

	it('prevents multiple concurrent loadMore calls', async () => {
		const mockFetch = vi
			.fn()
			.mockResolvedValueOnce({
				items: mockTransactions,
				nextCursor: 'cursor123',
			})
			.mockImplementation(
				() => new Promise(resolve => setTimeout(() => resolve(mockSecondPage), 100))
			);

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		act(() => {
			result.current.loadMore();
		});
		act(() => {
			result.current.loadMore(); // Second call while first is in flight
		});

		await waitFor(() =>
			expect(result.current.isLoadingMore).toBe(false)
		);

		// Should only fetch once
		expect(mockFetch).toHaveBeenCalledTimes(2);
	});

	it('reports loadMoreError on pagination failure', async () => {
		const mockFetch = vi
			.fn()
			.mockResolvedValueOnce(mockFirstPage)
			.mockRejectedValueOnce(new Error('Pagination error'));

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		act(() => {
			result.current.loadMore();
		});

		await waitFor(() => expect(result.current.loadMoreError).toBe(true));

		expect(result.current.loadMoreError).toBe(true);
		expect(result.current.transactions).toHaveLength(2); // Unchanged
	});

	it('retries initial fetch', async () => {
		const mockFetch = vi
			.fn()
			.mockRejectedValueOnce(new Error('First error'))
			.mockResolvedValueOnce(mockFirstPage);

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('error'));

		act(() => {
			result.current.retry();
		});

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.transactions).toHaveLength(2);
	});

	it('marks hasMore as false when nextCursor is undefined', async () => {
		const mockFetch = vi.fn().mockResolvedValue({
			items: mockTransactions,
			nextCursor: undefined,
		});

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.hasMore).toBe(false);
	});

	it('ignores stale responses from previous filter', async () => {
		let resolveFirstCall!: (value: WalletTransactionPage) => void;
		const firstCallPromise = new Promise(resolve => {
			resolveFirstCall = resolve as (value: WalletTransactionPage) => void;
		let resolveFirstCall!: (page: WalletTransactionPage) => void;
		const firstCallPromise = new Promise<WalletTransactionPage>(resolve => {
			resolveFirstCall = resolve;
		});

		const mockFetch = vi
			.fn()
			.mockReturnValueOnce(firstCallPromise)
			.mockResolvedValueOnce({
				items: [mockTransactions[1]],
				nextCursor: undefined,
			});

		const { result, rerender } = renderHook(
			({ filter }: { filter: TransactionTypeFilter }) =>
				useTransactionHistory({
					address: 'wallet123',
					filter,
					range: baseRange,
					fetchPage: mockFetch,
				}),
			{ initialProps: { filter: 'all' as never } }
		);

		// Change filter before first call resolves
		rerender({ filter: 'buy' as never });
			{ initialProps: { filter: 'all' as TransactionTypeFilter } }
		);

		// Change filter before first call resolves
		rerender({ filter: 'buys' });

		// Resolve first call after filter changed
		resolveFirstCall({ items: mockTransactions, nextCursor: undefined });

		await waitFor(() => expect(result.current.status).toBe('ready'));

		// Should only have the second call's data
		expect(result.current.transactions).toHaveLength(1);
		expect(result.current.transactions[0].type).toBe('buy');
	});

	it('handles empty page response', async () => {
		const mockFetch = vi.fn().mockResolvedValue({
			items: [],
			nextCursor: undefined,
		});

		const { result } = renderHook(() =>
			useTransactionHistory({
				address: 'wallet123',
				filter: 'all',
				range: baseRange,
				fetchPage: mockFetch,
			} as UseTransactionHistoryOptions)
		);

		await waitFor(() => expect(result.current.status).toBe('ready'));

		expect(result.current.transactions).toHaveLength(0);
		expect(result.current.hasMore).toBe(false);
	});
});
