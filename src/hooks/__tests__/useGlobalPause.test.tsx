import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function statusResponse(body: unknown, ok = true) {
	return {
		ok,
		json: () => Promise.resolve(body),
	} as Response;
}

async function loadHook() {
	vi.resetModules();
	const mod = await import('@/hooks/useGlobalPause');
	return mod.useGlobalPause;
}

describe('useGlobalPause', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('starts unpaused and picks up the paused state from the status endpoint', async () => {
		const fetchMock = vi.fn(() =>
			Promise.resolve(
				statusResponse({
					globalTradingPaused: true,
					pauseActivatedAt: '2026-12-21T20:00:00.000Z',
					pauseReason: 'Maintenance',
					resumeAt: '2026-12-21T23:00:00.000Z',
				})
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const useGlobalPause = await loadHook();

		const { result } = renderHook(() => useGlobalPause());
		expect(result.current.paused).toBe(false);

		await act(async () => {});
		expect(fetchMock).toHaveBeenCalledWith('/protocol/status');
		expect(result.current).toEqual({
			paused: true,
			pauseActivatedAt: '2026-12-21T20:00:00.000Z',
			pauseReason: 'Maintenance',
			resumeAt: '2026-12-21T23:00:00.000Z',
		});
	});

	it('keeps the last known state when the status request fails', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				statusResponse({ globalTradingPaused: true, pauseReason: 'Hold' })
			)
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValueOnce(statusResponse({}, false));
		vi.stubGlobal('fetch', fetchMock);
		const useGlobalPause = await loadHook();

		const { result } = renderHook(() => useGlobalPause());
		await act(async () => {});
		expect(result.current.paused).toBe(true);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});
		expect(result.current.paused).toBe(true);
		expect(result.current.pauseReason).toBe('Hold');

		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});
		expect(result.current.paused).toBe(true);
	});

	it('polls on an interval and stops polling after unmount', async () => {
		const fetchMock = vi.fn(() =>
			Promise.resolve(statusResponse({ globalTradingPaused: false }))
		);
		vi.stubGlobal('fetch', fetchMock);
		const useGlobalPause = await loadHook();

		const { unmount } = renderHook(() => useGlobalPause());
		await act(async () => {});
		expect(fetchMock).toHaveBeenCalledTimes(1);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(60_000);
		});
		expect(fetchMock).toHaveBeenCalledTimes(3);

		unmount();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(90_000);
		});
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	it('shares one poller across subscribers', async () => {
		const fetchMock = vi.fn(() =>
			Promise.resolve(statusResponse({ globalTradingPaused: true }))
		);
		vi.stubGlobal('fetch', fetchMock);
		const useGlobalPause = await loadHook();

		const first = renderHook(() => useGlobalPause());
		const second = renderHook(() => useGlobalPause());
		await act(async () => {});

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(first.result.current.paused).toBe(true);
		expect(second.result.current.paused).toBe(true);

		first.unmount();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);

		second.unmount();
	});
});
