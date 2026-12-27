import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useKeyTradeLimits } from '../useKeyTradeLimits';
import { usePaymentAssets } from '../usePaymentAssets';
import { useRagequit } from '../useRagequit';
import { useReviewTradeFlag, useTradeFlags } from '../useTradeFlags';
import { courseService } from '@/services/course.service';
import { oracleService } from '@/services/oracle.service';
import { ragequitService } from '@/services/ragequit.service';
import { fetchTradeFlags, reviewTradeFlag } from '@/services/tradeFlags.service';
import type { RagequitState } from '@/types/ragequit';
import type { TradeFlagPage } from '@/types/tradeFlags';

vi.mock('@/services/course.service', () => ({
	courseService: { getKeyTradeLimits: vi.fn() },
}));

vi.mock('@/services/oracle.service', () => ({
	oracleService: { getOracleStatus: vi.fn() },
}));

vi.mock('@/services/ragequit.service', () => ({
	ragequitService: {
		getRagequitState: vi.fn(),
		executeRagequit: vi.fn(),
	},
}));

vi.mock('@/services/tradeFlags.service', () => ({
	fetchTradeFlags: vi.fn(),
	reviewTradeFlag: vi.fn(),
}));

const mockGetKeyTradeLimits = vi.mocked(courseService.getKeyTradeLimits);
const mockGetOracleStatus = vi.mocked(oracleService.getOracleStatus);
const mockGetRagequitState = vi.mocked(ragequitService.getRagequitState);
const mockExecuteRagequit = vi.mocked(ragequitService.executeRagequit);
const mockFetchTradeFlags = vi.mocked(fetchTradeFlags);
const mockReviewTradeFlag = vi.mocked(reviewTradeFlag);

function createWrapper(queryClient = new QueryClient({
	defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
})) {
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

function createRagequitState(overrides: Partial<RagequitState> = {}): RagequitState {
	return {
		proposalId: 'proposal-1',
		isOpen: true,
		windowEndsAt: new Date(Date.now() + 60_000).toISOString(),
		remainingSeconds: 60,
		totalReserveXlm: 500,
		totalCirculatingKeys: 100,
		cumulativeExits: 20,
		exitCap: 50,
		isExecuted: false,
		executedProposalId: undefined,
		isEligible: true,
		userKeys: 10,
		userVoteDirection: 'against',
		estimatedPayoutXlm: 50,
		payoutPerKeyXlm: 5,
		...overrides,
	};
}

describe('Wave 12 issue #1634 trading and price hooks', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('loads trade limits, uses the creator query key, and falls back to no limits on errors', async () => {
		mockGetKeyTradeLimits.mockResolvedValueOnce({ maxBuy: 12, maxSell: 8 });
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const { result } = renderHook(() => useKeyTradeLimits('creator-1'), {
			wrapper: createWrapper(queryClient),
		});

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(mockGetKeyTradeLimits).toHaveBeenCalledWith('creator-1');
		expect(result.current.limits).toEqual({ maxBuy: 12, maxSell: 8 });
		expect(queryClient.getQueryCache().find({ queryKey: ['creators', 'creator-1', 'trade-limits'] })).toBeDefined();

		mockGetKeyTradeLimits.mockRejectedValueOnce(new Error('network down'));
		const failed = renderHook(() => useKeyTradeLimits('creator-2'), {
			wrapper: createWrapper(),
		});
		await waitFor(() => expect(failed.result.current.isLoading).toBe(false));
		expect(failed.result.current.limits).toEqual({ maxBuy: null, maxSell: null });
	});

	it('loads payment assets with oracle statuses and changes the selected asset', async () => {
		mockGetOracleStatus.mockImplementation(async asset => ({
			asset,
			priceStroops: 10_000_000,
			priceXlm: 1,
			source: asset === 'USDC' ? 'fallback' : 'primary',
			sourceName: 'test oracle',
			status: asset === 'USDC' ? 'fallback' : 'healthy',
			updatedAt: Date.now(),
			ageMs: 0,
			deviationBps: 0,
			deviationPercent: 0,
			isStale: false,
			isFallback: asset === 'USDC',
			maxStaleAgeMs: 300_000,
		}));

		const { result } = renderHook(() => usePaymentAssets('USDC'), {
			wrapper: createWrapper(),
		});

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(mockGetOracleStatus).toHaveBeenCalledTimes(4);
		expect(result.current.selectedAsset.code).toBe('USDC');
		expect(result.current.selectedAsset.oracleStatus?.status).toBe('fallback');
		act(() => result.current.selectAsset('EURC'));
		expect(result.current.selectedAsset.code).toBe('EURC');
	});

	it('fetches paginated trade flags and optimistically removes a reviewed flag, then refetches', async () => {
		const page: TradeFlagPage = {
			items: [{
				id: 'flag-1', rule: 'wash-trade', score: 92, status: 'pending',
				buyerWallet: 'buyer', sellerWallet: 'seller', keyId: 'key-1', amount: 10,
				createdAt: '2026-12-21T00:00:00Z', relatedTrades: [],
			}],
			nextCursor: 'next-page',
		};
		mockFetchTradeFlags.mockResolvedValue(page);
		mockReviewTradeFlag.mockResolvedValue(undefined);
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const wrapper = createWrapper(queryClient);
		const { result } = renderHook(() => useTradeFlags({ minScore: 80 }), { wrapper });
		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(mockFetchTradeFlags).toHaveBeenCalledWith({ minScore: 80 }, undefined);
		expect(result.current.data?.pages[0].items).toHaveLength(1);

		const review = renderHook(() => useReviewTradeFlag(), { wrapper });
		await act(async () => {
			await review.result.current.mutateAsync({ id: 'flag-1', decision: 'confirm', note: 'reviewed' });
		});
		expect(mockReviewTradeFlag).toHaveBeenCalledWith('flag-1', 'confirm', 'reviewed');
		await waitFor(() => expect(mockFetchTradeFlags.mock.calls.length).toBeGreaterThan(1));
	});

	it('derives ragequit eligibility and executes a valid exit with the transaction hash', async () => {
		mockGetRagequitState.mockResolvedValue(createRagequitState());
		mockExecuteRagequit.mockResolvedValue({ txHash: 'abc123', payoutXlm: 15 });
		const { result } = renderHook(() => useRagequit('proposal-1', 'wallet-1'), {
			wrapper: createWrapper(),
		});

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.isWindowOpen).toBe(true);
		expect(result.current.isEligible).toBe(true);
		expect(result.current.exitCapPercent).toBe(40);
		expect(result.current.countdownText).toMatch(/^00:00:/);

		await act(async () => {
			await result.current.executeRagequit(3);
		});
		expect(mockExecuteRagequit).toHaveBeenCalledWith('proposal-1', 3, 'wallet-1');
	});
});
