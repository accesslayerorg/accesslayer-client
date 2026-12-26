import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { routes } from '@/routes';
import RouteErrorBoundary from '@/components/common/RouteErrorBoundary';
import AdminTwoFactorGuard from '@/components/admin/AdminTwoFactorGuard';
import MarketingPage from '@/pages/MarketingPage';
import WatchlistPage from '@/pages/WatchlistPage';
import ScreenerPage from '@/pages/ScreenerPage';
import BacktestPage from '@/pages/BacktestPage';
import CollectionsPage from '@/pages/CollectionsPage';
import CollectionDetailPage from '@/pages/CollectionDetailPage';
import CreatorEarningsPage from '@/pages/CreatorEarningsPage';
import FlaggedTradesPage from '@/pages/FlaggedTradesPage';
import {
	navLinks,
	footerLinks,
} from '@/components/home/navigation';

type RouteEntry = {
	path: string;
	element: ReactElement;
};

const childRoutes = (
	routes[0] as { children: RouteEntry[] }
).children;

function findRoute(path: string): RouteEntry {
	const route = childRoutes.find(candidate => candidate.path === path);
	expect(route, `route ${path} should be registered`).toBeDefined();
	return route as RouteEntry;
}

function props(element: ReactElement): Record<string, unknown> {
	return element.props as Record<string, unknown>;
}

function expectWrappedRoute(
	path: string,
	routeName: string,
	page: unknown
): void {
	const route = findRoute(path);
	expect(route.element.type).toBe(RouteErrorBoundary);
	expect(props(route.element).routeName).toBe(routeName);
	expect((props(route.element).children as ReactElement).type).toBe(page);
}

describe('Reachable pages route configuration (#1560)', () => {
	it.each([
		['/about', 'About', MarketingPage],
		['/watchlist', 'Watchlist', WatchlistPage],
		['/screener', 'Key screener', ScreenerPage],
		['/tools/backtest', 'Backtest simulator', BacktestPage],
		['/collections', 'Collections', CollectionsPage],
		['/collections/:slug', 'Collection detail', CollectionDetailPage],
		['/creator/earnings', 'Creator earnings', CreatorEarningsPage],
		['/creator/:id/earnings', 'Creator earnings', CreatorEarningsPage],
	] as const)(
		'registers %s with its error boundary',
		(path, routeName, page) => {
			expectWrappedRoute(path, routeName, page);
		}
	);

	it('guards and wraps the flagged trades admin route', () => {
		const route = findRoute('/admin/flagged-trades');
		expect(route.element.type).toBe(AdminTwoFactorGuard);

		const boundary = props(route.element).children as ReactElement;
		expect(boundary.type).toBe(RouteErrorBoundary);
		expect(props(boundary).routeName).toBe('Flagged trades');
		expect((props(boundary).children as ReactElement).type).toBe(
			FlaggedTradesPage
		);
	});

	it('removes the obsolete LandingPage and its dedicated tests and hooks', () => {
		const root = process.cwd();
		expect(existsSync(resolve(root, 'src/pages/LandingPage.tsx'))).toBe(false);
		expect(
			existsSync(
				resolve(
					root,
					'src/pages/__tests__/CreatorProfilePage.integration.test.tsx'
				)
			)
		).toBe(false);
		expect(
			existsSync(resolve(root, 'src/pages/__tests__/creatorInfiniteScroll.test.tsx'))
		).toBe(false);
		expect(
			existsSync(resolve(root, 'src/hooks/useIdleRefreshPrompt.ts'))
		).toBe(false);
		expect(
			existsSync(resolve(root, 'src/hooks/useScrollPreservation.ts'))
		).toBe(false);
		expect(
			existsSync(resolve(root, 'src/components/common/IdleRefreshPrompt.tsx'))
		).toBe(false);

		const pageTests = readdirSync(resolve(root, 'src/pages/__tests__'));
		expect(
			pageTests.filter(name => name.startsWith('LandingPage'))
		).toEqual([]);

		const routeSource = readFileSync(resolve(root, 'src/routes.tsx'), 'utf8');
		expect(routeSource).not.toContain('LandingPage');
	});
});

describe('Navigation and sitemap consistency (#1560)', () => {
	it('links the newly routed pages from the primary navigation', () => {
		const headerTargets = navLinks.map(link => link.href);
		expect(headerTargets).toEqual(
			expect.arrayContaining([
				'/about',
				'/collections',
				'/screener',
			])
		);

		const footerTargets = footerLinks.map(link => link.href);
		expect(footerTargets).toEqual(
			expect.arrayContaining([
				'/about',
				'/collections',
				'/screener',
				'/tools/backtest',
			])
		);
	});

	it('includes every internal navigation target in the sitemap', () => {
		const sitemap = readFileSync(
			resolve(process.cwd(), 'public/sitemap.xml'),
			'utf8'
		);
		const sitemapPaths = [
			...sitemap.matchAll(/<loc>https:\/\/accesslayer\.xyz([^<]*)<\/loc>/g),
		].map(match => match[1] || '/');

		const internalTargets = [...navLinks, ...footerLinks]
			.filter(link => !link.external)
			.map(link => link.href);

		expect(sitemapPaths).toEqual(
			expect.arrayContaining([
				'/',
				'/about',
				'/watchlist',
				'/collections',
				'/screener',
				'/tools/backtest',
				...internalTargets,
			])
		);
	});
});
