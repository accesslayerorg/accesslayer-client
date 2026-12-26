import { act, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHookWithProviders } from '@/test';
import { formatCountdown, useRagequit } from '@/hooks/useRagequit';
import { queryKeys } from '@/lib/queryKeys';
import type { RagequitState } from '@/types/ragequit';

const mocks = vi.hoisted(() => ({
	getRagequitState: vi.fn(),
	executeRagequit: vi.fn(),
	transactionSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/ragequit.service', () => ({
	ragequitService: {
		getRagequitState: mocks.getRagequitState,
		executeRagequit: mocks.executeRagequit,
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: mocks.toastError,
		transactionSuccess: mocks.transactionSuccess,
	},
}));

function makeState(overrides: Partial<RagequitState> = {}): RagequitState {
	const windowEndsAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
	return {
		proposalId: 'prop-1',
		isOpen: true,
		windowEndsAt,
		remainingSeconds: 7200,
		totalReserveXlm: 50_000,
		totalCirculatingKeys: 10_000,
		cumulativeExits: 500,
		exitCap: 2000,
		isExecuted: false,
		executedProposalId: 'prop-1',
		isEligible: true,
		userKeys: 50,
		userVoteDirection: 'against',
		payoutPerKeyXlm: 5,
		estimatedPayoutXlm: 250,
		...overrides,
	};
}

describe('useRagequit (#1634)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('loads ragequit state for a proposal and exposes eligibility', async () => {
		mocks.getRagequitState.mockResolvedValue(makeState());

		const { result } = renderHookWithProviders(() =>
			useRagequit('prop-1', 'GUSER')
		);

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(mocks.getRagequitState).toHaveBeenCalledWith('prop-1', 'GUSER');
		expect(result.current.isWindowOpen).toBe(true);
		expect(result.current.isEligible).toBe(true);
		expect(result.current.userKeys).toBe(50);
		expect(result.current.estimatedPayoutXlm).toBe(250);
		expect(result.current.totalReserveXlm).toBe(50_000);
		expect(result.current.exitCapPercent).toBe(25);
		expect(result.current.error).toBeNull();
	});

	it('does not fetch when proposalId is empty', () => {
		const { result } = renderHookWithProviders(() => useRagequit(''));

		expect(result.current.isLoading).toBe(false);
		expect(mocks.getRagequitState).not.toHaveBeenCalled();
		expect(result.current.userKeys).toBe(0);
		expect(result.current.isEligible).toBe(false);
	});

	it('surfaces the fetch error', async () => {
		mocks.getRagequitState.mockRejectedValue(new Error('oracle down'));

		const { result } = renderHookWithProviders(() => useRagequit('prop-1'));

		await waitFor(() => expect(result.current.error).toBeTruthy());
		expect(result.current.error?.message).toBe('oracle down');
		expect(result.current.data).toBeUndefined();
	});

	it('marks the user ineligible when the window is closed', async () => {
		mocks.getRagequitState.mockResolvedValue(
			makeState({
				isOpen: false,
				windowEndsAt: new Date(Date.now() - 1000).toISOString(),
				isEligible: false,
				ineligibilityReason: 'The ragequit window for this proposal has closed.',
			})
		);

		const { result } = renderHookWithProviders(() => useRagequit('prop-1'));

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.isWindowOpen).toBe(false);
		expect(result.current.isEligible).toBe(false);
		expect(result.current.ineligibilityReason).toMatch(/window .* closed/i);
	});

	it('uses the ragequit query key for the proposal and wallet', async () => {
		mocks.getRagequitState.mockResolvedValue(makeState());

		const { queryClient } = renderHookWithProviders(() =>
			useRagequit('prop-9', 'GWALLET')
		);

		await waitFor(() =>
			expect(
				queryClient.getQueryData(queryKeys.ragequit.state('prop-9', 'GWALLET'))
			).toBeTruthy()
		);
	});

	it('executes a ragequit, toasts success, and invalidates the cache', async () => {
		mocks.getRagequitState.mockResolvedValue(makeState());
		mocks.executeRagequit.mockResolvedValue({
			txHash: 'abc123',
			payoutXlm: 25,
		});

		const { result, queryClient } = renderHookWithProviders(() =>
			useRagequit('prop-1', 'GUSER')
		);
		const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		await act(async () => {
			await result.current.executeRagequit(5);
		});

		expect(mocks.executeRagequit).toHaveBeenCalledWith('prop-1', 5, 'GUSER');
		expect(mocks.transactionSuccess).toHaveBeenCalled();
		expect(invalidate).toHaveBeenCalledWith({
			queryKey: queryKeys.ragequit.all(),
		});
	});

	it('toasts the mutation error when executeRagequit fails', async () => {
		mocks.getRagequitState.mockResolvedValue(makeState());
		mocks.executeRagequit.mockRejectedValue(new Error('window closed'));

		const { result } = renderHookWithProviders(() => useRagequit('prop-1'));
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		await expect(result.current.executeRagequit(5)).rejects.toThrow(
			'window closed'
		);
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith('window closed')
		);
	});

	it('refetches when the query is invalidated', async () => {
		mocks.getRagequitState
			.mockResolvedValueOnce(makeState({ userKeys: 50 }))
			.mockResolvedValueOnce(makeState({ userKeys: 40 }));

		const { result, queryClient } = renderHookWithProviders(() =>
			useRagequit('prop-1')
		);

		await waitFor(() => expect(result.current.userKeys).toBe(50));

		await act(async () => {
			await queryClient.invalidateQueries({
				queryKey: queryKeys.ragequit.all(),
			});
		});

		await waitFor(() => expect(result.current.userKeys).toBe(40));
		expect(mocks.getRagequitState).toHaveBeenCalledTimes(2);
	});
});

describe('formatCountdown (#1634)', () => {
	it('formats remaining seconds as HH:MM:SS', () => {
		expect(formatCountdown(3661)).toBe('01:01:01');
	});

	it('formats multi-day windows with a day prefix', () => {
		expect(formatCountdown(90_000)).toBe('1d 01h 00m');
	});

	it('reports a closed window at zero', () => {
		expect(formatCountdown(0)).toBe('00:00:00 (Window Ended)');
		expect(formatCountdown(-5)).toBe('00:00:00 (Window Ended)');
	});
});
