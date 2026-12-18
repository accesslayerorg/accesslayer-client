/**
 * Tests for legacy /creator/... alias redirects.
 *
 * Each alias must redirect to the canonical /creators/... path, preserving
 * URL parameters and query strings.
 */
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from '@/routes';

function getHref(initialPath: string): string {
	const router = createMemoryRouter(routes, {
		initialEntries: [initialPath],
	});
	render(<RouterProvider router={router} />);
	return router.state.location.pathname + router.state.location.search;
}

describe('legacy /creator/:id redirect', () => {
	it('redirects /creator/alice to /creators/alice', () => {
		expect(getHref('/creator/alice')).toBe('/creators/alice');
	});

	it('redirects /creator/42 to /creators/42', () => {
		expect(getHref('/creator/42')).toBe('/creators/42');
	});

	it('preserves query string on /creator/:id redirect', () => {
		expect(getHref('/creator/alice?ref=0xabc')).toBe('/creators/alice?ref=0xabc');
	});

	it('preserves multiple query params on /creator/:id redirect', () => {
		expect(getHref('/creator/alice?utm_source=twitter&utm_medium=social')).toBe(
			'/creators/alice?utm_source=twitter&utm_medium=social'
		);
	});
});

describe('legacy /creator/:id/dashboard redirect', () => {
	it('redirects /creator/alice/dashboard to /creators/alice/dashboard', () => {
		expect(getHref('/creator/alice/dashboard')).toBe('/creators/alice/dashboard');
	});

	it('redirects /creator/42/dashboard to /creators/42/dashboard', () => {
		expect(getHref('/creator/42/dashboard')).toBe('/creators/42/dashboard');
	});

	it('preserves query string on /creator/:id/dashboard redirect', () => {
		expect(getHref('/creator/alice/dashboard?tab=keys')).toBe(
			'/creators/alice/dashboard?tab=keys'
		);
	});
});

describe('canonical /creators/:id routes are unaffected', () => {
	it('serves /creators/alice without redirecting', () => {
		expect(getHref('/creators/alice')).toBe('/creators/alice');
	});

	it('serves /creators/alice/dashboard without redirecting', () => {
		expect(getHref('/creators/alice/dashboard')).toBe('/creators/alice/dashboard');
	});
});
