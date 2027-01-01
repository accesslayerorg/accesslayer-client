import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

function mockMatchMedia(initialMatches: boolean) {
	const listeners = new Set<() => void>();
	const media = {
		matches: initialMatches,
		media: '(prefers-reduced-motion: reduce)',
		onchange: null,
		addEventListener: vi.fn((_event: string, listener: () => void) => {
			listeners.add(listener);
		}),
		removeEventListener: vi.fn((_event: string, listener: () => void) => {
			listeners.delete(listener);
		}),
		addListener: vi.fn(),
		removeListener: vi.fn(),
		dispatchEvent: vi.fn(() => false),
	};
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => media)
	);
	return { media, listeners };
}

describe('usePrefersReducedMotion', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns the current preference on mount', () => {
		mockMatchMedia(true);
		const { result } = renderHook(() => usePrefersReducedMotion());
		expect(result.current).toBe(true);
	});

	it('returns false when reduced motion is not preferred', () => {
		mockMatchMedia(false);
		const { result } = renderHook(() => usePrefersReducedMotion());
		expect(result.current).toBe(false);
	});

	it('updates when the preference changes and cleans up on unmount', () => {
		const { media, listeners } = mockMatchMedia(false);
		const { result, unmount } = renderHook(() => usePrefersReducedMotion());
		expect(listeners.size).toBe(1);

		media.matches = true;
		act(() => {
			listeners.forEach(listener => listener());
		});
		expect(result.current).toBe(true);

		unmount();
		expect(media.removeEventListener).toHaveBeenCalledWith(
			'change',
			expect.any(Function)
		);
		expect(listeners.size).toBe(0);
	});
});
