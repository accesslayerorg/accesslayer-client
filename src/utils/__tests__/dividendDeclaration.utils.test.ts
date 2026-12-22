import { describe, expect, it } from 'vitest';
import type { KeyHolderEntry } from '@/services/course.service';
import {
	DEFAULT_DIVIDEND_TOKEN,
	DIVIDEND_PREVIEW_TOP_HOLDERS,
	DIVIDEND_TOKENS,
	MIN_DIVIDEND_AMOUNT,
	computeDividendHolderSummary,
	computeDividendPreview,
	formatDividendAmount,
	getDividendAmountError,
	getEligibleDividendHolders,
	parseDividendAmount,
} from '../dividendDeclaration.utils';

function holder(
	id: string,
	displayName: string,
	keyCount: number,
	walletAddress = `G${id}`
): KeyHolderEntry {
	return { id, displayName, walletAddress, keyCount };
}

describe('dividend declaration utils (#1657)', () => {
	describe('DIVIDEND_PREVIEW_TOP_HOLDERS', () => {
		it('shows the top 10 holders', () => {
			expect(DIVIDEND_PREVIEW_TOP_HOLDERS).toBe(10);
		});
	});

	describe('getEligibleDividendHolders', () => {
		it('drops holders without keys and sorts by holding size descending', () => {
			const eligible = getEligibleDividendHolders([
				holder('a', 'Alice', 5),
				holder('b', 'Bob', 0),
				holder('c', 'Carol', 12),
				holder('d', 'Dan', -3),
			]);

			expect(eligible.map(h => h.id)).toEqual(['c', 'a']);
		});

		it('returns an empty array for missing input', () => {
			expect(getEligibleDividendHolders(undefined)).toEqual([]);
			expect(getEligibleDividendHolders(null)).toEqual([]);
		});
	});

	describe('computeDividendPreview', () => {
		const holders = [
			holder('h1', 'Alice', 400, 'GALICE'),
			holder('h2', 'Bob', 300, 'GBOB'),
			holder('h3', 'Carol', 200, 'GCAROL'),
			holder('h4', 'Dave', 100, 'GDPAVE'),
			holder('zero', 'Zed', 0, 'GZED'),
		];

		it('allocates the pool pro-rata by key count', () => {
			const preview = computeDividendPreview(holders, 1000);

			// Eligible keys: 400 + 300 + 200 + 100 = 1000
			expect(preview).toHaveLength(4);
			expect(preview[0]).toMatchObject({
				walletAddress: 'GALICE',
				keyCount: 400,
				estimatedAmount: 400,
			});
			expect(preview[0].share).toBeCloseTo(0.4, 5);
			expect(preview[1].estimatedAmount).toBe(300);
			expect(preview[2].estimatedAmount).toBe(200);
			expect(preview[3].estimatedAmount).toBe(100);
		});

		it('sorts by holding size descending and caps the preview at 10', () => {
			const many = Array.from({ length: 12 }, (_, index) =>
				holder(`h${index}`, `Holder ${index}`, index + 1, `GW${index}`)
			).reverse();

			const preview = computeDividendPreview(many, 130);

			expect(preview).toHaveLength(DIVIDEND_PREVIEW_TOP_HOLDERS);
			expect(preview[0].keyCount).toBe(12);
			expect(preview[9].keyCount).toBe(3);
			// The two smallest holders fall outside the top 10
			expect(preview.some(entry => entry.keyCount <= 2)).toBe(false);
		});

		it('keeps holders with zero keys out of the preview', () => {
			const preview = computeDividendPreview(holders, 1000);
			expect(preview.some(entry => entry.walletAddress === 'GZED')).toBe(
				false
			);
		});

		it('returns an empty preview without a positive amount or holders', () => {
			expect(computeDividendPreview(holders, 0)).toEqual([]);
			expect(computeDividendPreview(holders, Number.NaN)).toEqual([]);
			expect(computeDividendPreview([], 100)).toEqual([]);
		});

		it('rounds each holder amount to two decimals', () => {
			const preview = computeDividendPreview(
				[holder('a', 'Alice', 1), holder('b', 'Bob', 2)],
				10
			);
			expect(preview).toHaveLength(2);
			// Sorted by holding size: Bob (2 keys) comes before Alice (1 key).
			expect(preview[0].walletAddress).toBe('Gb');
			expect(preview[0].estimatedAmount).toBe(6.67);
			expect(preview[1].estimatedAmount).toBe(3.33);
		});
	});

	describe('computeDividendHolderSummary', () => {
		const holders = [
			holder('a', 'Alice', 40),
			holder('b', 'Bob', 30),
			holder('c', 'Carol', 30),
			holder('z', 'Zed', 0),
		];

		it('counts eligible holders and computes the average share', () => {
			const summary = computeDividendHolderSummary(holders, 300);

			expect(summary.totalHolders).toBe(3);
			expect(summary.totalKeys).toBe(100);
			expect(summary.averageShare).toBe(100);
		});

		it('rounds the average share to two decimals', () => {
			const summary = computeDividendHolderSummary(
				[
					holder('a', 'Alice', 1),
					holder('b', 'Bob', 1),
					holder('c', 'C', 1),
				],
				100
			);
			expect(summary.averageShare).toBe(33.33);
		});

		it('returns zeroed summary for no eligible holders', () => {
			expect(computeDividendHolderSummary([], 100)).toEqual({
				totalHolders: 0,
				totalKeys: 0,
				averageShare: 0,
			});
		});
	});

	describe('parseDividendAmount', () => {
		it('parses a finite numeric input with up to 7 decimals', () => {
			expect(parseDividendAmount('12.5')).toBe(12.5);
			expect(parseDividendAmount(' 40 ')).toBe(40);
			expect(parseDividendAmount('0.0000001')).toBeCloseTo(0.0000001, 10);
		});

		it('returns null for empty, non-numeric or over-precise input', () => {
			expect(parseDividendAmount('')).toBeNull();
			expect(parseDividendAmount('abc')).toBeNull();
			expect(parseDividendAmount('1.12345678')).toBeNull();
		});
	});

	describe('getDividendAmountError', () => {
		it('requires an amount', () => {
			expect(getDividendAmountError('')).toBe('Dividend amount is required');
			expect(getDividendAmountError('   ')).toBe(
				'Dividend amount is required'
			);
		});

		it('rejects non-numeric input', () => {
			expect(getDividendAmountError('abc')).toBe(
				'Enter a valid number with up to 7 decimals'
			);
		});

		it('enforces the minimum dividend amount', () => {
			expect(MIN_DIVIDEND_AMOUNT).toBe(1);
			expect(getDividendAmountError('0.5')).toBe(
				`Minimum dividend is ${MIN_DIVIDEND_AMOUNT} ${DEFAULT_DIVIDEND_TOKEN}`
			);
			expect(getDividendAmountError('0')).toBe(
				`Minimum dividend is ${MIN_DIVIDEND_AMOUNT} ${DEFAULT_DIVIDEND_TOKEN}`
			);
		});

		it('accepts amounts at or above the minimum', () => {
			expect(getDividendAmountError('1')).toBeNull();
			expect(getDividendAmountError('250.75')).toBeNull();
		});
	});

	describe('formatDividendAmount', () => {
		it('formats in the given token with two decimals', () => {
			expect(formatDividendAmount(25, 'XLM')).toBe('25.00 XLM');
			expect(formatDividendAmount(12.345, 'USDC')).toBe('12.35 USDC');
		});

		it('falls back to zero for missing values', () => {
			expect(formatDividendAmount(null, 'EURC')).toBe('0.00 EURC');
		});
	});

	describe('token list', () => {
		it('includes XLM, USDC, EURC and WETH', () => {
			expect([...DIVIDEND_TOKENS]).toEqual(['XLM', 'USDC', 'EURC', 'WETH']);
		});
	});
});
