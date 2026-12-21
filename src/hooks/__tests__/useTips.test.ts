// src/hooks/__tests__/useTips.test.ts
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import showToast from '@/utils/toast.util';
import {
	useTipsLeaderboard,
	useRecentTips,
	useSendTip,
} from '../useTips';
import { tipsService } from '@/services/tips.service';
import { queryKeys } from '@/lib/queryKeys';

vi.mock('@/services/tips.service', () => ({
	tipsService: {
		getTipsLeaderboard: vi.fn(),
		getRecentTips: vi.fn(),
		sendTip: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: vi.fn(),
	},
}));

const mockedTipsService = vi.mocked(tipsService);
const mockedSuccess = vi.mocked(showToast.success);

function createWrapper() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return {
		wrapper: function Wrapper({ children }: { children: React.ReactNode }) {
			return React.createElement(
				QueryClientProvider,
				{ client: queryClient },
				children
			);
		},
		queryClient,
	};
}

const creatorId = 'creator-1';
const LEADERBOARD = [
	{ rank: 1, wallet: 'wallet-a', totalTipped: 100, lastTipAt: '2026-01-02T00:00:00Z' },
	{ rank: 2, wallet: 'wallet-b', totalTipped: 50, lastTipAt: '2026-01-01T00:00:00Z' },
];
const RECENT_TIPS = [
	{ id: 'tip-2', wallet: 'wallet-a', amount: 10, message: null, createdAt: '2026-01-02T00:00:00Z' },
	{ id: 'tip-1', wallet: 'wallet-b', amount: 5, message: 'Nice!', createdAt: '2026-01-01T00:00:00Z' },
];

describe('useTips', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('useTipsLeaderboard returns leaderboard entries', async () => {
		mockedTipsService.getTipsLeaderboard.mockResolvedValue(LEADERBOARD);

		const { wrapper } = createWrapper();

		const { result } = renderHook(() => useTipsLeaderboard(creatorId), {
			wrapper,
		});

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(result.current.data).toEqual(LEADERBOARD);
		expect(mockedTipsService.getTipsLeaderboard).toHaveBeenCalledWith(creatorId);
	});

	it('useRecentTips returns recent tips', async () => {
		mockedTipsService.getRecentTips.mockResolvedValue(RECENT_TIPS);

		const { wrapper } = createWrapper();

		const { result } = renderHook(() => useRecentTips(creatorId), { wrapper });

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(result.current.data).toEqual(RECENT_TIPS);
	});

	it('useSendTip submits a tip, invalidates both queries, and shows success toast', async () => {
		mockedTipsService.sendTip.mockResolvedValue({
			txHash: 'tx-123',
			amount: 10,
			message: 'Great key!',
		});

		const { wrapper, queryClient } = createWrapper();

		const { result } = renderHook(() => useSendTip(creatorId), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ amount: 10, message: 'Great key!' });
		});

		expect(mockedTipsService.sendTip).toHaveBeenCalledWith(creatorId, {
			amount: 10,
			message: 'Great key!',
		});

		// Both tips queries should be invalidated after a successful send.
		expect(
			queryClient.getQueryData(queryKeys.tips.leaderboard(creatorId))
		).toBeUndefined();
		expect(queryClient.getQueryData(queryKeys.tips.recent(creatorId))).toBeUndefined();

		expect(mockedSuccess).toHaveBeenCalledWith('Tip sent successfully');
	});
});
