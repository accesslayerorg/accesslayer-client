import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCreatorStreams, useStream } from '@/hooks/useStream';
import { creatorStreamContractService } from '@/services/creatorStreamContract.service';
import type { EarningsStream } from '@/types/stream';

const { showToastError, showToastTransactionSuccess } = vi.hoisted(() => ({
	showToastError: vi.fn(),
	showToastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/creatorStreamContract.service', () => ({
	creatorStreamContractService: {
		getStream: vi.fn(),
		getStreams: vi.fn(),
		withdraw: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		error: showToastError,
		transactionSuccess: showToastTransactionSuccess,
	},
}));

const START = Date.parse('2026-12-21T20:00:00.000Z');

function makeStream(overrides: Partial<EarningsStream> = {}): EarningsStream {
	return {
		id: 'stream-1',
		creatorAddress: 'GCREATOR',
		keyId: 'key-1',
		keySymbol: 'ONE',
		keyName: 'Creator One',
		fundedAmount: 100,
		withdrawnAmount: 10,
		ratePerSecond: 0.1,
		startTime: START,
		stopTime: START + 1000 * 1000,
		lastWithdrawalTime: START,
		isPaused: false,
		withdrawals: [],
		...overrides,
	};
}

describe('useStream', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(Date, 'now').mockReturnValue(START + 100_000);
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('loads a stream and derives the claimable balance', async () => {
		vi.mocked(creatorStreamContractService.getStream).mockResolvedValue(
			makeStream()
		);

		const { result } = renderHook(() => useStream('stream-1'), { wrapper });
		expect(result.current.isLoading).toBe(true);
		expect(result.current.claimable).toBe(0);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.funded).toBe(100);
		expect(result.current.withdrawn).toBe(10);
		expect(result.current.rate).toBe(0.1);
		expect(result.current.isPaused).toBe(false);
		// 100 seconds at 0.1 XLM/s accrued 10, minus 10 already withdrawn.
		expect(result.current.claimable).toBeCloseTo(0);

		vi.mocked(Date.now).mockReturnValue(START + 110_000);
		await waitFor(() => expect(result.current.claimable).toBeCloseTo(1), {
			timeout: 3000,
		});
	});

	it('freezes the claimable balance while the stream is paused', async () => {
		vi.mocked(creatorStreamContractService.getStream).mockResolvedValue(
			makeStream({ isPaused: true, pausedAt: START + 200_000 })
		);

		const { result } = renderHook(() => useStream('stream-1'), { wrapper });
		await waitFor(() => expect(result.current.isPaused).toBe(true));
		// Accrual froze at 200 seconds: 20 accrued, 10 withdrawn.
		expect(result.current.claimable).toBeCloseTo(10);

		vi.mocked(Date.now).mockReturnValue(START + 400_000);
		await act(async () => {
			await new Promise(resolve => setTimeout(resolve, 1100));
		});
		expect(result.current.claimable).toBeCloseTo(10);
	});

	it('does not fetch without a stream id', async () => {
		const { result } = renderHook(() => useStream(''), { wrapper });

		await act(async () => {});
		expect(creatorStreamContractService.getStream).not.toHaveBeenCalled();
		expect(result.current.stream).toBeUndefined();
		expect(result.current.withdrawals).toEqual([]);
		expect(result.current.error).toBeNull();
	});

	it('surfaces a stream load failure', async () => {
		vi.mocked(creatorStreamContractService.getStream).mockRejectedValue(
			new Error('stream not found')
		);

		const { result } = renderHook(() => useStream('missing'), { wrapper });

		await waitFor(() =>
			expect(result.current.error?.message).toBe('stream not found')
		);
		expect(result.current.claimable).toBe(0);
	});

	it('withdraws, toasts with the hash and refreshes the stream', async () => {
		vi.mocked(creatorStreamContractService.getStream).mockResolvedValue(
			makeStream()
		);
		vi.mocked(creatorStreamContractService.withdraw).mockResolvedValue({
			id: 'withdrawal-1',
			txHash: 'abc123',
			hash: 'abc123',
			amountXlm: 5,
			feeXlm: 0.01,
			netAmountXlm: 4.99,
			timestamp: '2026-12-21T20:02:00.000Z',
			explorerUrl: 'https://example.com/tx/abc123',
		} as never);

		const { result } = renderHook(() => useStream('stream-1'), { wrapper });
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		await act(async () => {
			await result.current.withdraw(5);
		});

		expect(creatorStreamContractService.withdraw).toHaveBeenCalledWith(
			'stream-1',
			5,
			'GCREATOR',
			expect.objectContaining({ id: 'stream-1' })
		);
		expect(showToastTransactionSuccess).toHaveBeenCalledWith(
			'Successfully withdrew 5.00 XLM from stream!',
			undefined,
			'abc123',
			'https://stellar.expert/explorer/testnet/tx/abc123'
		);
		await waitFor(() =>
			expect(creatorStreamContractService.getStream).toHaveBeenCalledTimes(2)
		);
	});

	it('shows an error toast when a withdrawal fails', async () => {
		vi.mocked(creatorStreamContractService.getStream).mockResolvedValue(
			makeStream()
		);
		vi.mocked(creatorStreamContractService.withdraw).mockRejectedValue(
			new Error('insufficient claimable balance')
		);

		const { result } = renderHook(() => useStream('stream-1'), { wrapper });
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		await act(async () => {
			await expect(result.current.withdraw(500)).rejects.toThrow(
				'insufficient claimable balance'
			);
		});
		expect(showToastError).toHaveBeenCalledWith(
			'insufficient claimable balance'
		);
	});
});

describe('useCreatorStreams', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		vi.clearAllMocks();
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
	});

	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('lists streams for a creator', async () => {
		vi.mocked(creatorStreamContractService.getStreams).mockResolvedValue([
			makeStream(),
		]);

		const { result } = renderHook(() => useCreatorStreams('GCREATOR'), {
			wrapper,
		});

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(creatorStreamContractService.getStreams).toHaveBeenCalledWith(
			'GCREATOR'
		);
		expect(result.current.streams).toHaveLength(1);
		expect(result.current.error).toBeNull();
	});

	it('returns an empty list and surfaces failures', async () => {
		vi.mocked(creatorStreamContractService.getStreams)
			.mockResolvedValueOnce([])
			.mockRejectedValueOnce(new Error('down'));

		const empty = renderHook(() => useCreatorStreams('GNONE'), { wrapper });
		await waitFor(() => expect(empty.result.current.isLoading).toBe(false));
		expect(empty.result.current.streams).toEqual([]);

		const failing = renderHook(() => useCreatorStreams('GBAD'), { wrapper });
		await waitFor(() =>
			expect(failing.result.current.error?.message).toBe('down')
		);
		expect(failing.result.current.streams).toEqual([]);
	});
});
