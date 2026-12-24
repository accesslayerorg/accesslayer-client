import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useEthersProvider', () => ({
	useEthersProvider: vi.fn(),
}));

// Keep the hook's default-chain resolution free of the wagmi/env import chain.
vi.mock('@/lib/web3/chains', () => ({
	defaultChain: { id: 84532, name: 'Base Sepolia' },
}));

import { useEthersProvider } from '@/hooks/useEthersProvider';
import { useStellarConnectionQuality } from '@/hooks/useStellarConnectionQuality';

type EthersProvider = ReturnType<typeof useEthersProvider>;

const mockUseEthersProvider = vi.mocked(useEthersProvider);

/**
 * Builds a fake ethers provider whose `getBlockNumber` reports a scripted
 * latency per call. `performance.now()` is stubbed so the hook's measured
 * round-trip time is deterministic instead of wall-clock dependent.
 */
function createProviderWithLatencies(latencySequenceMs: number[]) {
	let clock = 0;
	let call = 0;

	vi.spyOn(performance, 'now').mockImplementation(() => clock);

	const getBlockNumber = vi.fn(async () => {
		const latency =
			latencySequenceMs[Math.min(call, latencySequenceMs.length - 1)] ?? 0;
		call += 1;
		clock += latency;
		return 1;
	});

	return {
		provider: { getBlockNumber } as unknown as EthersProvider,
		getBlockNumber,
	};
}

/** Flushes the microtasks that the hook's async sampling relies on. */
const flush = async () => {
	await act(async () => {
		await Promise.resolve();
		await Promise.resolve();
	});
};

describe('useStellarConnectionQuality (#1637)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('reports offline while no provider is available', async () => {
		mockUseEthersProvider.mockReturnValue(undefined);

		const { result } = renderHook(() => useStellarConnectionQuality(1000));
		await flush();

		expect(result.current.quality.quality).toBe('offline');
		expect(result.current.quality.label).toBe('Offline');
		expect(result.current.latencyMs).toBeNull();
		expect(result.current.lastCheckedAt).toBeNull();
		expect(result.current.isChecking).toBe(false);
	});

	it('classifies a fast RPC response as excellent', async () => {
		const { provider } = createProviderWithLatencies([120]);
		mockUseEthersProvider.mockReturnValue(provider);

		const { result } = renderHook(() => useStellarConnectionQuality(60_000));
		await flush();

		expect(result.current.quality.quality).toBe('excellent');
		expect(result.current.quality.tone).toBe('success');
		expect(result.current.latencyMs).toBe(120);
		expect(result.current.lastCheckedAt).not.toBeNull();
		expect(result.current.isChecking).toBe(false);
	});

	it('classifies a moderately slow RPC response as good', async () => {
		const { provider } = createProviderWithLatencies([1000]);
		mockUseEthersProvider.mockReturnValue(provider);

		const { result } = renderHook(() => useStellarConnectionQuality(60_000));
		await flush();

		expect(result.current.quality.quality).toBe('good');
		expect(result.current.latencyMs).toBe(1000);
	});

	it('classifies a very slow RPC response as degraded', async () => {
		const { provider } = createProviderWithLatencies([2000]);
		mockUseEthersProvider.mockReturnValue(provider);

		const { result } = renderHook(() => useStellarConnectionQuality(60_000));
		await flush();

		expect(result.current.quality.quality).toBe('degraded');
		expect(result.current.quality.tone).toBe('warning');
		expect(result.current.latencyMs).toBe(2000);
	});

	it('reports offline and clears latency when the RPC request rejects', async () => {
		const getBlockNumber = vi.fn().mockRejectedValue(new Error('rpc down'));
		mockUseEthersProvider.mockReturnValue({
			getBlockNumber,
		} as unknown as EthersProvider);

		const { result } = renderHook(() => useStellarConnectionQuality(60_000));
		await flush();

		expect(getBlockNumber).toHaveBeenCalled();
		expect(result.current.quality.quality).toBe('offline');
		expect(result.current.quality.tone).toBe('destructive');
		expect(result.current.latencyMs).toBeNull();
		expect(result.current.lastCheckedAt).not.toBeNull();
		expect(result.current.isChecking).toBe(false);
	});

	it('re-checks the connection on the configured poll interval', async () => {
		vi.useFakeTimers();
		const getBlockNumber = vi.fn().mockResolvedValue(1);
		mockUseEthersProvider.mockReturnValue({
			getBlockNumber,
		} as unknown as EthersProvider);

		renderHook(() => useStellarConnectionQuality(5000));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(getBlockNumber).toHaveBeenCalledTimes(1);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(5000);
		});
		expect(getBlockNumber).toHaveBeenCalledTimes(2);
	});

	it('stops polling once the hook unmounts', async () => {
		vi.useFakeTimers();
		const getBlockNumber = vi.fn().mockResolvedValue(1);
		mockUseEthersProvider.mockReturnValue({
			getBlockNumber,
		} as unknown as EthersProvider);

		const { unmount } = renderHook(() => useStellarConnectionQuality(5000));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(getBlockNumber).toHaveBeenCalledTimes(1);

		unmount();

		await act(async () => {
			await vi.advanceTimersByTimeAsync(20_000);
		});
		expect(getBlockNumber).toHaveBeenCalledTimes(1);
	});

	it('only averages the four most recent latency samples', async () => {
		vi.useFakeTimers();
		// First sample is a 3000ms outlier; the following four are 100ms.
		const { provider } = createProviderWithLatencies([3000, 100, 100, 100, 100]);
		mockUseEthersProvider.mockReturnValue(provider);

		const { result } = renderHook(() => useStellarConnectionQuality(1000));

		for (let i = 0; i < 5; i += 1) {
			await act(async () => {
				await vi.advanceTimersByTimeAsync(1000);
			});
		}

		// Capped at the latest four 100ms samples → excellent. Without the cap
		// the 3000ms outlier would drag the average into "good".
		expect(result.current.quality.quality).toBe('excellent');
		expect(result.current.latencyMs).toBe(100);
	});
});
