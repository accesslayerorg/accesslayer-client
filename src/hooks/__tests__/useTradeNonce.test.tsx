import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTradeNonce } from '@/hooks/useTradeNonce';
import * as nonceServiceModule from '@/services/nonce.service';

function createWrapper() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: 0 } },
	});
	return function Wrapper({ children }: { children: ReactNode }) {
		return (
			<QueryClientProvider client={queryClient}>
				{children}
			</QueryClientProvider>
		);
	};
}

describe('useTradeNonce', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('fetches nonce on enable, counts down, and auto-refreshes at zero', async () => {
		vi.useFakeTimers();
		let nowMs = 1_700_000_000_000;
		const fetchSpy = vi
			.spyOn(nonceServiceModule, 'fetchWalletNonce')
			.mockImplementationOnce(async wallet => ({
				nonce: 'nonce-first',
				ttlSeconds: 3,
				expiresAt: nowMs + 3_000,
				wallet,
			}))
			.mockImplementationOnce(async wallet => ({
				nonce: 'nonce-second',
				ttlSeconds: 300,
				expiresAt: nowMs + 300_000,
				wallet,
			}));

		const { result } = renderHook(
			() =>
				useTradeNonce({
					walletAddress: 'GWALLET_1',
					enabled: true,
					now: () => nowMs,
				}),
			{ wrapper: createWrapper() }
		);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(10);
		});

		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect(result.current.nonce).toBe('nonce-first');
		expect(result.current.formattedCountdown).toBe('00:03');

		// Advance 3 seconds to reach zero -> triggers auto-refresh
		await act(async () => {
			nowMs += 3_000;
			await vi.advanceTimersByTimeAsync(3_000);
		});

		expect(fetchSpy).toHaveBeenCalledTimes(2);
		expect(result.current.nonce).toBe('nonce-second');
		expect(result.current.formattedCountdown).toBe('05:00');
	});

	it('auto-refreshes and sets re-sign prompt on stale nonce API error', async () => {
		const fetchSpy = vi
			.spyOn(nonceServiceModule, 'fetchWalletNonce')
			.mockResolvedValueOnce({
				nonce: 'nonce-stale',
				ttlSeconds: 300,
				expiresAt: Date.now() + 300_000,
				wallet: 'GWALLET_2',
			})
			.mockResolvedValueOnce({
				nonce: 'nonce-fresh',
				ttlSeconds: 300,
				expiresAt: Date.now() + 300_000,
				wallet: 'GWALLET_2',
			});

		const { result } = renderHook(
			() =>
				useTradeNonce({
					walletAddress: 'GWALLET_2',
					enabled: true,
				}),
			{ wrapper: createWrapper() }
		);

		await waitFor(() => {
			expect(result.current.nonce).toBe('nonce-stale');
		});

		let handled = false;
		await act(async () => {
			handled = await result.current.handleNonceError(
				new Error('STALE_NONCE: nonce expired')
			);
		});

		expect(handled).toBe(true);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		expect(result.current.nonce).toBe('nonce-fresh');
		expect(result.current.needsResignPrompt).toBe(true);
	});
});
