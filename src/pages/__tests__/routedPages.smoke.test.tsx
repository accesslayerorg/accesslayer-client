import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/routes';
import { apiClient } from '@/services/api.service';

vi.mock('@/services/atomicSwap.service', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/atomicSwap.service')>();
	return {
		...actual,
		fetchAtomicSwapProposal: vi.fn(async () => null),
		fetchUserAtomicSwapProposals: vi.fn(async () => []),
		fetchAtomicSwapHistory: vi.fn(async () => ({
			entries: [],
			nextCursor: null,
		})),
	};
});

interface RouteNode {
	path?: string;
	children?: RouteNode[];
}

const PARAM_VALUES: Record<string, string> = {
	id: 'creator-1',
	handle: 'alice',
	token: 'unsub-token',
	keyId: 'creator-1',
	wallet: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
	address: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
	proposalId: 'proposal-1',
	grantId: 'grant-1',
};

function collectPaths(nodes: RouteNode[]): string[] {
	const paths: string[] = [];
	for (const node of nodes) {
		if (node.path) paths.push(node.path);
		if (node.children) paths.push(...collectPaths(node.children));
	}
	return paths;
}

function materializePath(routePath: string): string {
	if (routePath === '*') return '/this-route-does-not-exist';
	return routePath.replace(/:([A-Za-z0-9_]+)/g, (_, name: string) => {
		return PARAM_VALUES[name] ?? 'sample';
	});
}

function declaredRoutePathsFromSource(): string[] {
	const source = readFileSync(
		path.resolve(__dirname, '../../routes.tsx'),
		'utf8'
	);
	return [...source.matchAll(/path:\s*'([^']+)'/g)].map(match => match[1]);
}

const ROUTE_PATHS = collectPaths(routes as RouteNode[]);

const IGNORED_CONSOLE_PATTERNS = [
	/not wrapped in act/i,
	/React Router Future Flag/i,
	/Error: Not implemented/i,
	/Received NaN for the `%s` attribute/i,
];

describe('routed page smoke tests (#1567)', () => {
	let consoleErrors: string[] = [];
	const originalError = console.error;

	beforeEach(() => {
		consoleErrors = [];
		console.error = (...args: unknown[]) => {
			const message = args.map(String).join(' ');
			if (!IGNORED_CONSOLE_PATTERNS.some(pattern => pattern.test(message))) {
				consoleErrors.push(message);
			}
			originalError.apply(console, args as []);
		};

		if (!globalThis.IntersectionObserver) {
			class MockIntersectionObserver {
				observe() {}
				unobserve() {}
				disconnect() {}
				takeRecords() {
					return [];
				}
			}
			globalThis.IntersectionObserver =
				MockIntersectionObserver as unknown as typeof IntersectionObserver;
			window.IntersectionObserver =
				MockIntersectionObserver as unknown as typeof IntersectionObserver;
		}

		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: RequestInfo | URL) => {
				const url = String(input);
				const body = url.includes('openapi.json')
					? {
							openapi: '3.0.0',
							info: { title: 'Access Layer API', version: '1.0.0' },
							paths: {},
							tags: [],
							servers: [{ url: 'https://api.example.test' }],
						}
					: {
							success: true,
							data: [],
							message: 'ok',
							entries: [],
							nextCursor: null,
						};
				return {
					ok: true,
					status: 200,
					json: async () => body,
					text: async () => JSON.stringify(body),
				};
			})
		);

		apiClient.defaults.adapter = async config => ({
			data: { success: true, data: [], message: 'ok' },
			status: 200,
			statusText: 'OK',
			headers: {},
			config,
		});
	});

	afterEach(() => {
		console.error = originalError;
		vi.unstubAllGlobals();
		cleanup();
	});

	it('covers every path declared in routes.tsx', () => {
		expect([...ROUTE_PATHS].sort()).toEqual(
			declaredRoutePathsFromSource().sort()
		);
		expect(ROUTE_PATHS.length).toBeGreaterThan(0);
	});

	it.each(ROUTE_PATHS)(
		'renders %s without a blank screen or console errors',
		async routePath => {
			const entry = materializePath(routePath);
			const router = createMemoryRouter(routes, { initialEntries: [entry] });

			render(<RouterProvider router={router} />);

			await waitFor(
				() => {
					const headings = screen.queryAllByRole('heading');
					const main = screen.queryByRole('main');
					const hasText = Boolean(document.body.textContent?.trim());
					expect(headings.length > 0 || Boolean(main) || hasText).toBe(true);
				},
				{ timeout: 4000 }
			);

			expect(consoleErrors).toEqual([]);
		}
	);
});
