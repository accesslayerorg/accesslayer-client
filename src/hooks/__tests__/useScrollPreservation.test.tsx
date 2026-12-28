import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScrollPreservation } from '@/hooks/useScrollPreservation';

describe('useScrollPreservation', () => {
	let scrollTo: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		window.sessionStorage.clear();
		scrollTo = vi.fn();
		vi.stubGlobal('scrollTo', scrollTo);
		vi.stubGlobal(
			'requestAnimationFrame',
			vi.fn((callback: FrameRequestCallback) => {
				callback(0);
				return 1;
			})
		);
		Object.defineProperty(window, 'scrollY', {
			value: 0,
			writable: true,
			configurable: true,
		});
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('restores the saved position for the current tab', () => {
		window.sessionStorage.setItem('landing.feed', '420');

		renderHook(() =>
			useScrollPreservation('feed', { storageKey: 'landing' })
		);

		expect(scrollTo).toHaveBeenCalledWith({
			top: 420,
			behavior: 'instant',
		});
	});

	it('saves the previous tab position when switching tabs', () => {
		const { rerender } = renderHook(
			({ tab }: { tab: string }) =>
				useScrollPreservation(tab, { storageKey: 'landing' }),
			{ initialProps: { tab: 'feed' } }
		);

		Object.defineProperty(window, 'scrollY', {
			value: 260,
			writable: true,
			configurable: true,
		});
		rerender({ tab: 'creators' });

		expect(window.sessionStorage.getItem('landing.feed')).toBe('260');
	});

	it('saves the position as the user scrolls', () => {
		renderHook(() =>
			useScrollPreservation('feed', { storageKey: 'landing' })
		);

		Object.defineProperty(window, 'scrollY', {
			value: 135,
			writable: true,
			configurable: true,
		});
		act(() => {
			window.dispatchEvent(new Event('scroll'));
		});

		expect(window.sessionStorage.getItem('landing.feed')).toBe('135');
	});

	it('does nothing when disabled', () => {
		window.sessionStorage.setItem('landing.feed', '420');
		renderHook(() =>
			useScrollPreservation('feed', {
				storageKey: 'landing',
				enabled: false,
			})
		);

		act(() => {
			window.dispatchEvent(new Event('scroll'));
		});

		expect(scrollTo).not.toHaveBeenCalled();
		expect(window.sessionStorage.getItem('landing.feed')).toBe('420');
	});

	it('ignores a saved value that is not a number', () => {
		window.sessionStorage.setItem('landing.feed', 'not-a-number');

		renderHook(() =>
			useScrollPreservation('feed', { storageKey: 'landing' })
		);

		expect(scrollTo).not.toHaveBeenCalled();
	});

	it('honours the restore delay and cancels it on unmount', () => {
		vi.useFakeTimers();
		window.sessionStorage.setItem('landing.feed', '300');

		const first = renderHook(() =>
			useScrollPreservation('feed', {
				storageKey: 'landing',
				restoreDelay: 200,
			})
		);
		expect(scrollTo).not.toHaveBeenCalled();

		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(scrollTo).toHaveBeenCalledWith({
			top: 300,
			behavior: 'instant',
		});
		first.unmount();

		scrollTo.mockClear();
		const second = renderHook(() =>
			useScrollPreservation('feed', {
				storageKey: 'landing',
				restoreDelay: 200,
			})
		);
		second.unmount();
		act(() => {
			vi.advanceTimersByTime(500);
		});
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it('removes the scroll listener on unmount', () => {
		const removeSpy = vi.spyOn(window, 'removeEventListener');
		const { unmount } = renderHook(() =>
			useScrollPreservation('feed', { storageKey: 'landing' })
		);

		unmount();

		expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
	});
});
