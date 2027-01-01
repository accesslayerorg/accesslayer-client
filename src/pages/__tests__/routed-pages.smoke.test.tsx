import { cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/routes';

type RoutedChild = {
	path?: string;
};

const childRoutes = (routes[0] as { children: RoutedChild[] }).children;

function representativePath(path: string): string {
	if (path === '*') return '/smoke-not-found';

	return path.replace(/:([^/]+)/g, (_match, parameter: string) => {
		const values: Record<string, string> = {
			slug: 'smoke-collection',
			id: 'smoke-id',
			keyId: 'smoke-key',
			wallet: 'GSMOKE',
			address: 'GSMOKE',
			handle: 'smoke-handle',
			token: 'smoke-token',
			proposalId: 'smoke-proposal',
			grantId: 'smoke-grant',
		};
		return values[parameter] ?? `smoke-${parameter}`;
	});
}

const routedPages = childRoutes
	.filter((route): route is RoutedChild & { path: string } =>
		Boolean(route.path)
	)
	.map(route => ({
		pattern: route.path,
		url: representativePath(route.path),
	}));

const originalIntersectionObserver = globalThis.IntersectionObserver;

beforeAll(() => {
	class SmokeIntersectionObserver implements IntersectionObserver {
		readonly root = null;
		readonly rootMargin = '';
		readonly thresholds: readonly number[] = [];

		disconnect() {}
		observe() {}
		unobserve() {}
		takeRecords(): IntersectionObserverEntry[] {
			return [];
		}
	}

	Object.defineProperty(globalThis, 'IntersectionObserver', {
		configurable: true,
		writable: true,
		value: SmokeIntersectionObserver,
	});
});

afterAll(() => {
	Object.defineProperty(globalThis, 'IntersectionObserver', {
		configurable: true,
		writable: true,
		value: originalIntersectionObserver,
	});
});

afterEach(() => {
	cleanup();
});

describe('routed page render smoke coverage (#1567)', () => {
	it.each(routedPages)('renders $pattern at $url', ({ url }) => {
		const router = createMemoryRouter(routes, {
			initialEntries: [url],
		});

		const view = render(<RouterProvider router={router} />);
		expect(view.container).toBeTruthy();
		view.unmount();
	});
});
