import { describe, expect, it } from 'vitest';
import {
	deriveTickerSymbol,
	formatTickerChange,
	getChangeDirection,
	mergeTickerItems,
	type TickerKeyInput,
} from '@/utils/ticker.utils';

const watchA: TickerKeyInput = {
	id: 'a',
	title: 'Alpha Key',
	instructorId: 'alpha',
	price: 1,
	change24h: 2,
};
const watchB: TickerKeyInput = {
	id: 'b',
	title: 'Beta Key',
	instructorId: 'beta',
	price: 2,
	change24h: -1,
};
const trendB: TickerKeyInput = {
	id: 'b',
	title: 'Beta Key',
	price: 2.5,
	change24h: 3,
};
const trendC: TickerKeyInput = {
	id: 'c',
	title: 'Gamma Key',
	price: 5,
	change24h: 0,
};

describe('mergeTickerItems (#1483)', () => {
	it('puts watched keys first and de-duplicates trending keys', () => {
		const items = mergeTickerItems({
			watchlist: [watchA, watchB],
			trending: [trendB, trendC],
			source: 'both',
		});
		expect(items.map(item => item.id)).toEqual(['a', 'b', 'c']);
		expect(items.find(item => item.id === 'b')?.origin).toBe('both');
		expect(items.find(item => item.id === 'a')?.origin).toBe('watchlist');
		expect(items.find(item => item.id === 'c')?.origin).toBe('trending');
	});

	it('respects the selected source', () => {
		expect(
			mergeTickerItems({
				watchlist: [watchA],
				trending: [trendC],
				source: 'watchlist',
			}).map(i => i.id)
		).toEqual(['a']);
		expect(
			mergeTickerItems({
				watchlist: [watchA],
				trending: [trendC],
				source: 'trending',
			}).map(i => i.id)
		).toEqual(['c']);
	});

	it('prefers the latest prices over watchlist snapshots', () => {
		const latestPrices = new Map<string, TickerKeyInput>([
			['a', { id: 'a', priceStroops: 42_000_000, change24h: 7.5 }],
		]);
		const [item] = mergeTickerItems({
			watchlist: [watchA],
			trending: [],
			latestPrices,
			source: 'watchlist',
		});
		expect(item.price).toBeCloseTo(4.2);
		expect(item.change24h).toBe(7.5);
	});

	it('drops keys without a known price and caps trending keys', () => {
		const items = mergeTickerItems({
			watchlist: [{ id: 'x', title: 'No price' }],
			trending: [trendB, trendC],
			source: 'both',
			trendingLimit: 1,
		});
		expect(items.map(item => item.id)).toEqual(['b']);
	});
});

describe('ticker formatting', () => {
	it('uses an explicit sign so colour is not the only cue', () => {
		expect(formatTickerChange(4.2)).toBe('+4.20%');
		expect(formatTickerChange(-1.05)).toBe('\u22121.05%');
		expect(formatTickerChange(0)).toBe('0.00%');
		expect(formatTickerChange(null)).toBe('—');
	});

	it('derives directions and symbols', () => {
		expect(getChangeDirection(1)).toBe('up');
		expect(getChangeDirection(-1)).toBe('down');
		expect(getChangeDirection(0)).toBe('flat');
		expect(getChangeDirection(null)).toBe('unknown');
		expect(deriveTickerSymbol({ id: '1', instructorId: '@lena' })).toBe(
			'LENA'
		);
		expect(deriveTickerSymbol({ id: '1', title: 'Lena Markov' })).toBe('LM');
	});
});
