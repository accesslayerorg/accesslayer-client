import type { BrowserContext, Route } from '@playwright/test';
import {
	CREATOR_FIXTURES,
	LEADERBOARD_FIXTURES,
} from '../fixtures/api.fixtures';

/** Requests seen by the mocked API, for assertions. */
export interface ApiLog {
	requests: { method: string; path: string }[];
}

function ok(route: Route, data: unknown) {
	return route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({ success: true, data, message: 'ok' }),
	});
}

function notFound(route: Route) {
	return route.fulfill({
		status: 404,
		contentType: 'application/json',
		body: JSON.stringify({ success: false, message: 'Not mocked in e2e' }),
	});
}

function matchCreators(query: string) {
	const q = query.trim().toLowerCase();
	return CREATOR_FIXTURES.filter(
		creator =>
			creator.title.toLowerCase().includes(q) ||
			creator.instructorId.toLowerCase().includes(q)
	);
}

/**
 * Blocks every request that leaves the preview server and answers the
 * backend (`/api/**`) from fixtures, so no test calls a real network.
 */
export async function mockNetwork(context: BrowserContext): Promise<ApiLog> {
	const log: ApiLog = { requests: [] };

	// Anything that is not the local preview server is aborted.
	await context.route(
		url => !['127.0.0.1', 'localhost'].includes(url.hostname),
		route => route.abort('blockedbyclient')
	);

	await context.route('**/api/**', async route => {
		const request = route.request();
		const url = new URL(request.url());
		const path = url.pathname.replace(/^\/api/, '');
		log.requests.push({ method: request.method(), path });

		if (request.method() !== 'GET') {
			return ok(route, { success: true, txHash: `0x${'ab'.repeat(32)}` });
		}

		if (path === '/courses' || path === '/courses/') {
			return ok(route, CREATOR_FIXTURES);
		}
		const courseMatch = /^\/courses\/([^/]+)$/.exec(path);
		if (courseMatch) {
			const creator = CREATOR_FIXTURES.find(c => c.id === courseMatch[1]);
			return creator ? ok(route, creator) : notFound(route);
		}
		if (path === '/leaderboard/volume')
			return ok(route, LEADERBOARD_FIXTURES);
		if (/^\/wallets\/[^/]+\/holdings$/.test(path)) {
			const creator = CREATOR_FIXTURES[0];
			return ok(route, [
				{
					creatorId: creator.id,
					quantity: 2,
					price: creator.price,
					priceStroops: creator.priceStroops,
					creatorShareSupply: creator.creatorShareSupply,
				},
			]);
		}
		if (path === '/keys/search') {
			return ok(route, matchCreators(url.searchParams.get('q') ?? ''));
		}
		if (path === '/search') {
			const keys = matchCreators(url.searchParams.get('q') ?? '');
			return ok(route, {
				keys: keys.map(key => ({
					id: key.id,
					title: key.title,
					price: key.price,
				})),
				creators: [],
				transactions: [],
			});
		}
		return notFound(route);
	});

	return log;
}
