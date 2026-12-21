import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useTradeCooldown } from '@/hooks/useTradeCooldown';
import * as useTradeCooldownStatusModule from '@/hooks/useTradeCooldownStatus';
import * as tradeCooldownUtils from '@/utils/tradeCooldown.utils';
import type { UseQueryResult } from '@tanstack/react-query';
import type {
	TradeCooldownStatus,
	ActiveTradeCooldown,
} from '@/utils/tradeCooldown.utils';

// Mock the dependencies
vi.mock('@/hooks/useTradeCooldownStatus');
vi.mock('@/utils/tradeCooldown.utils');

describe('useTradeCooldown (#998)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it('returns inactive cooldown when no data is available', () => {
		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: null,
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(null);

		const { result } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(result.current.isActive).toBe(false);
		expect(result.current.remainingSeconds).toBe(0);
		expect(result.current.cooldown).toBe(null);
	});

	it('starts with the initial remaining seconds', () => {
		const mockCooldown: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 120,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(mockCooldown);

		vi.mocked(tradeCooldownUtils.getCooldownRemainingSeconds).mockReturnValue(
			120
		);
		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'You can trade this key again in 2m 00s.'
		);

		const { result } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(result.current.isActive).toBe(true);
		expect(result.current.remainingSeconds).toBe(120);
		expect(result.current.cooldown).toBe(mockCooldown);
	});

	it('updates remaining seconds every second', async () => {
		const mockCooldown: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 120,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(mockCooldown);

		const getRemainingSecondsMock = vi.mocked(
			tradeCooldownUtils.getCooldownRemainingSeconds
		);
		getRemainingSecondsMock.mockReturnValueOnce(120);
		getRemainingSecondsMock.mockReturnValueOnce(119);
		getRemainingSecondsMock.mockReturnValueOnce(118);

		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'tooltip'
		);

		const { result } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(result.current.remainingSeconds).toBe(120);

		vi.advanceTimersByTime(1000);

		await waitFor(() => {
			expect(result.current.remainingSeconds).toBe(119);
		});

		vi.advanceTimersByTime(1000);

		await waitFor(() => {
			expect(result.current.remainingSeconds).toBe(118);
		});
	});

	it('stops updating when cooldown reaches zero', async () => {
		const mockCooldown: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 2,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(mockCooldown);

		const getRemainingSecondsMock = vi.mocked(
			tradeCooldownUtils.getCooldownRemainingSeconds
		);
		getRemainingSecondsMock.mockReturnValueOnce(2);
		getRemainingSecondsMock.mockReturnValueOnce(1);
		getRemainingSecondsMock.mockReturnValueOnce(0);

		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'tooltip'
		);

		const { result } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(result.current.isActive).toBe(true);

		vi.advanceTimersByTime(1000);
		await waitFor(() => {
			expect(result.current.remainingSeconds).toBe(1);
		});

		vi.advanceTimersByTime(1000);
		await waitFor(() => {
			expect(result.current.remainingSeconds).toBe(0);
			expect(result.current.isActive).toBe(false);
		});
	});

	it('cleans up interval on unmount', () => {
		const mockCooldown: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 120,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(mockCooldown);

		vi.mocked(tradeCooldownUtils.getCooldownRemainingSeconds).mockReturnValue(
			120
		);
		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'tooltip'
		);

		const setIntervalSpy = vi.spyOn(global, 'setInterval');
		const clearIntervalSpy = vi.spyOn(global, 'clearInterval');

		const { unmount } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(setIntervalSpy).toHaveBeenCalled();

		unmount();

		expect(clearIntervalSpy).toHaveBeenCalled();
	});

	it('recalculates when wallet changes', () => {
		const mockCooldown1: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 120,
			cooldownDurationSeconds: 300,
		};

		const mockCooldown2: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 60,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		const getRemainingSecondsMock = vi.mocked(
			tradeCooldownUtils.getCooldownRemainingSeconds
		);
		getRemainingSecondsMock.mockReturnValueOnce(120).mockReturnValueOnce(60);

		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'tooltip'
		);

		const resolveActiveCooldownMock = vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		);
		resolveActiveCooldownMock.mockReturnValueOnce(mockCooldown1);

		const { result, rerender } = renderHook(
			({ wallet }: { wallet: string }) => useTradeCooldown('key-1', wallet),
			{ initialProps: { wallet: 'wallet-1' } }
		);

		expect(result.current.remainingSeconds).toBe(120);

		resolveActiveCooldownMock.mockReturnValueOnce(mockCooldown2);

		rerender({ wallet: 'wallet-2' });

		expect(result.current.remainingSeconds).toBe(60);
	});

	it('formats the tooltip with cooldown duration', () => {
		const mockCooldown: ActiveTradeCooldown = {
			creatorId: 'key-1',
			nextBuyAllowedAt: Math.floor(Date.now() / 1000) + 120,
			cooldownDurationSeconds: 300,
		};

		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: { creatorId: 'key-1' },
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(mockCooldown);

		vi.mocked(tradeCooldownUtils.getCooldownRemainingSeconds).mockReturnValue(
			120
		);
		vi.mocked(tradeCooldownUtils.formatTradeCooldownTooltip).mockReturnValue(
			'You can trade this key again in 2m 00s. This key enforces a 5m 00s cooldown between trades, set by the creator.'
		);

		const { result } = renderHook(() =>
			useTradeCooldown('key-1', 'wallet-1')
		);

		expect(
			tradeCooldownUtils.formatTradeCooldownTooltip
		).toHaveBeenCalledWith(120, 300);
		expect(result.current.tooltipText).toContain('2m 00s');
		expect(result.current.tooltipText).toContain('5m 00s');
	});

	it('requires both keyId and walletAddress to fetch cooldown', () => {
		const mockReturn: UseQueryResult<TradeCooldownStatus | null> = {
			data: null,
			isLoading: false,
			error: null,
		} as UseQueryResult<TradeCooldownStatus | null>;

		vi.mocked(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).mockReturnValue(mockReturn);

		vi.mocked(
			useTradeCooldownStatusModule.resolveActiveTradeCooldown
		).mockReturnValue(null);

		renderHook(() => useTradeCooldown('', 'wallet-1'));

		expect(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).toHaveBeenCalledWith('', 'wallet-1');

		vi.clearAllMocks();

		renderHook(() => useTradeCooldown('key-1', null));

		expect(
			useTradeCooldownStatusModule.useTradeCooldownStatus
		).toHaveBeenCalledWith('key-1', null);
	});
});
