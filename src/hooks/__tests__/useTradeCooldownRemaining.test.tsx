import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
	useTradeCooldownRemaining,
	useTradeCooldownStatus,
} from '../useTradeCooldownStatus';
import { courseService } from '@/services/course.service';

vi.mock('@/services/course.service', async importOriginal => {
	const original =
		await importOriginal<typeof import('@/services/course.service')>();
	return {
		...original,
		courseService: {
			...original.courseService,
			getTradeCooldownStatus: vi.fn(),
			getKeyWalletCooldown: vi.fn(),
		},
	};
});

const mockKeyLevel = vi.mocked(courseService.getTradeCooldownStatus);
const mockWallet = vi.mocked(courseService.getKeyWalletCooldown);

describe('useTradeCooldownStatus with GET /keys/:id/cooldown/:wallet (#1653)', () => {
	let queryClient: QueryClient;
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		mockKeyLevel.mockReset();
		mockWallet.mockReset();
	});

	it('uses the per-wallet remaining_seconds and skips the key-level endpoint', async () => {
		const before = Math.floor(Date.now() / 1000);
		mockWallet.mockResolvedValue({
			remaining_seconds: 120,
			cooldown_seconds: 300,
		});

		const { result } = renderHook(
			() => useTradeCooldownStatus('key-1', 'GWALLET'),
			{ wrapper }
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(mockWallet).toHaveBeenCalledWith('key-1', 'GWALLET');
		expect(mockKeyLevel).not.toHaveBeenCalled();
		const next = result.current.data?.nextBuyAllowedAt as number;
		expect(next).toBeGreaterThanOrEqual(before + 120);
		expect(next).toBeLessThanOrEqual(before + 122);
		expect(result.current.data?.cooldownDurationSeconds).toBe(300);
	});

	it('treats remaining_seconds 0 as no cooldown without falling back', async () => {
		mockWallet.mockResolvedValue({ remaining_seconds: 0 });

		const { result } = renderHook(
			() => useTradeCooldownStatus('key-1', 'GWALLET'),
			{ wrapper }
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data?.nextBuyAllowedAt).toBeNull();
		expect(mockKeyLevel).not.toHaveBeenCalled();
	});

	it('falls back to the key-level endpoint when the wallet endpoint 404s', async () => {
		mockWallet.mockResolvedValue(null);
		mockKeyLevel.mockResolvedValue({ nextBuyAllowedAt: 1_900_000_000 });

		const { result } = renderHook(
			() => useTradeCooldownStatus('key-1', 'GWALLET'),
			{ wrapper }
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(mockKeyLevel).toHaveBeenCalledWith('key-1');
		expect(result.current.data?.nextBuyAllowedAt).toBe(1_900_000_000);
	});

	it('does not fetch without a connected wallet', () => {
		renderHook(() => useTradeCooldownStatus('key-1', null), { wrapper });
		expect(mockWallet).not.toHaveBeenCalled();
	});
});

describe('useTradeCooldownRemaining (#1653)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-21T12:00:00Z'));
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	const nowSec = () => Math.floor(Date.now() / 1000);

	it('counts down every second and stops at zero', () => {
		const cooldown = { nextBuyAllowedAt: nowSec() + 3 };
		const { result } = renderHook(() => useTradeCooldownRemaining(cooldown));

		expect(result.current).toBe(3);
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(result.current).toBe(2);
		act(() => {
			vi.advanceTimersByTime(2000);
		});
		expect(result.current).toBe(0);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('does not restart when handed an equal cooldown object each render', () => {
		const target = nowSec() + 10;
		const { result, rerender } = renderHook(() =>
			useTradeCooldownRemaining({ nextBuyAllowedAt: target })
		);

		act(() => {
			vi.advanceTimersByTime(4000);
		});
		rerender();
		expect(result.current).toBe(6);
		expect(vi.getTimerCount()).toBe(1);
	});

	it('returns 0 with no cooldown', () => {
		const { result } = renderHook(() => useTradeCooldownRemaining(null));
		expect(result.current).toBe(0);
		expect(vi.getTimerCount()).toBe(0);
	});
});
