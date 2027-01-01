import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRouteChangeLogging } from '@/hooks/useRouteChangeLogging';

type RouteState = { location: { pathname: string } };

function fakeRouter(initialPath: string) {
	let listener: ((state: RouteState) => void) | null = null;
	const unsubscribe = vi.fn(() => {
		listener = null;
	});
	const router = {
		state: { location: { pathname: initialPath } },
		subscribe: vi.fn((next: (state: RouteState) => void) => {
			listener = next;
			return unsubscribe;
		}),
	};
	return {
		router,
		unsubscribe,
		navigate(pathname: string) {
			router.state.location.pathname = pathname;
			listener?.({ location: { pathname } });
		},
	};
}

describe('useRouteChangeLogging', () => {
	beforeEach(() => {
		vi.stubEnv('MODE', 'development');
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	it('logs the first route and each change after it', () => {
		const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
		const { router, navigate } = fakeRouter('/');

		renderHook(() => useRouteChangeLogging(router));
		expect(debug).toHaveBeenCalledWith(
			'[route-change]',
			expect.objectContaining({ from_route: null, to_route: '/' })
		);

		navigate('/creators');
		expect(debug).toHaveBeenLastCalledWith(
			'[route-change]',
			expect.objectContaining({
				from_route: '/',
				to_route: '/creators',
				time_since_last_nav_ms: expect.any(Number),
			})
		);
	});

	it('does not log the same route twice in a row', () => {
		const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
		const { router, navigate } = fakeRouter('/creators');

		renderHook(() => useRouteChangeLogging(router));
		navigate('/creators');
		navigate('/creators');

		expect(debug).toHaveBeenCalledTimes(1);
	});

	it('unsubscribes on unmount', () => {
		vi.spyOn(console, 'debug').mockImplementation(() => {});
		const { router, unsubscribe, navigate } = fakeRouter('/');
		const debug = vi.mocked(console.debug);

		const { unmount } = renderHook(() => useRouteChangeLogging(router));
		unmount();
		expect(unsubscribe).toHaveBeenCalledTimes(1);

		navigate('/settings');
		expect(debug).toHaveBeenCalledTimes(1);
	});

	it('stays quiet in test mode', () => {
		vi.stubEnv('MODE', 'test');
		const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
		const { router } = fakeRouter('/');

		renderHook(() => useRouteChangeLogging(router));

		expect(debug).not.toHaveBeenCalled();
		expect(router.subscribe).not.toHaveBeenCalled();
	});
});
