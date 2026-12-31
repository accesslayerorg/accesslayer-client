import { describe, expect, it } from 'vitest';
import {
	FEE_SPLIT_BPS_TOTAL,
	computeFeeSplitRows,
	normalizeFeeSplitConfig,
	normalizeFeeSplitTriplet,
} from '@/utils/feeSplit.utils';
import { STROOPS_PER_XLM } from '@/constants/stellar';

describe('feeSplit utils (#1671)', () => {
	describe('normalizeFeeSplitConfig', () => {
		it('reads camelCase basis points', () => {
			expect(
				normalizeFeeSplitConfig({
					treasuryBps: 4000,
					creatorBps: 3000,
					lpPoolBps: 3000,
				})
			).toEqual({
				treasuryBps: 4000,
				creatorBps: 3000,
				lpPoolBps: 3000,
			});
		});

		it('reads snake_case basis points', () => {
			expect(
				normalizeFeeSplitConfig({
					treasury_bps: 5000,
					creator_bps: 3000,
					lp_pool_bps: 2000,
				})
			).toEqual({
				treasuryBps: 5000,
				creatorBps: 3000,
				lpPoolBps: 2000,
			});
		});

		it('converts percentage fields to basis points', () => {
			expect(
				normalizeFeeSplitConfig({
					treasuryPercent: 50,
					creatorPercent: 25,
					lpPoolPercent: 25,
				})
			).toEqual({
				treasuryBps: 5000,
				creatorBps: 2500,
				lpPoolBps: 2500,
			});
		});

		it('reads nested destination objects with bps or percent values', () => {
			expect(
				normalizeFeeSplitConfig({
					treasury: { bps: 4000 },
					creator: { percent: 30 },
					lpPool: { bps: 3000 },
				})
			).toEqual({
				treasuryBps: 4000,
				creatorBps: 3000,
				lpPoolBps: 3000,
			});
		});

		it('reads an array of split allocations', () => {
			expect(
				normalizeFeeSplitConfig({
					splits: [
						{ destination: 'treasury', bps: 4000 },
						{ destination: 'creator', bps: 3000 },
						{ destination: 'lp_pool', bps: 3000 },
					],
				})
			).toEqual({
				treasuryBps: 4000,
				creatorBps: 3000,
				lpPoolBps: 3000,
			});
		});

		it('unwraps a { data } envelope', () => {
			expect(
				normalizeFeeSplitConfig({
					data: { treasuryBps: 2500, creatorBps: 5000, lpPoolBps: 2500 },
				})
			).toEqual({
				treasuryBps: 2500,
				creatorBps: 5000,
				lpPoolBps: 2500,
			});
		});

		it('returns null when no usable split is present', () => {
			expect(normalizeFeeSplitConfig(null)).toBeNull();
			expect(normalizeFeeSplitConfig({})).toBeNull();
			expect(
				normalizeFeeSplitConfig({
					treasuryBps: 0,
					creatorBps: 0,
					lpPoolBps: 0,
				})
			).toBeNull();
			expect(normalizeFeeSplitConfig('not-a-split')).toBeNull();
		});

		it('normalizes shares that do not add up to 10,000 bps so they sum to 100%', () => {
			const config = normalizeFeeSplitConfig({
				treasuryBps: 5000,
				creatorBps: 5000,
				lpPoolBps: 5000,
			});
			expect(config).not.toBeNull();
			expect(
				config!.treasuryBps + config!.creatorBps + config!.lpPoolBps
			).toBe(FEE_SPLIT_BPS_TOTAL);
			expect(config!.treasuryBps).toBe(3334);
			expect(config!.creatorBps).toBe(3333);
			expect(config!.lpPoolBps).toBe(3333);
		});
	});

	describe('normalizeFeeSplitTriplet', () => {
		it('clamps negatives to zero and keeps a valid 100% split intact', () => {
			expect(normalizeFeeSplitTriplet(7000, 2000, 1000)).toEqual({
				treasuryBps: 7000,
				creatorBps: 2000,
				lpPoolBps: 1000,
			});
			expect(normalizeFeeSplitTriplet(-100, 10000, 0)).toEqual({
				treasuryBps: 0,
				creatorBps: 10000,
				lpPoolBps: 0,
			});
		});

		it('returns null when the total is zero', () => {
			expect(normalizeFeeSplitTriplet(0, 0, 0)).toBeNull();
		});
	});

	describe('computeFeeSplitRows', () => {
		it('allocates the total fee across the three rows from a 100% config', () => {
			const rows = computeFeeSplitRows(
				{ treasuryBps: 4000, creatorBps: 3000, lpPoolBps: 3000 },
				10 * STROOPS_PER_XLM
			);

			expect(rows.map(row => row.id)).toEqual([
				'treasury',
				'creator',
				'lpPool',
			]);
			expect(rows.map(row => row.label)).toEqual([
				'Treasury',
				'Creator',
				'LP Pool',
			]);
			expect(rows.map(row => row.bps)).toEqual([4000, 3000, 3000]);
			expect(rows.map(row => row.percent)).toEqual([40, 30, 30]);
			expect(rows.map(row => row.amountStroops)).toEqual([
				4 * STROOPS_PER_XLM,
				3 * STROOPS_PER_XLM,
				3 * STROOPS_PER_XLM,
			]);
			expect(rows.reduce((sum, row) => sum + row.amountStroops, 0)).toBe(
				10 * STROOPS_PER_XLM
			);
			expect(rows.reduce((sum, row) => sum + row.bps, 0)).toBe(
				FEE_SPLIT_BPS_TOTAL
			);
		});

		it('assigns rounding dust so the row amounts add up to the exact total', () => {
			const rows = computeFeeSplitRows(
				{ treasuryBps: 3334, creatorBps: 3333, lpPoolBps: 3333 },
				100
			);

			expect(rows.map(row => row.amountStroops)).toEqual([34, 33, 33]);
			expect(rows.reduce((sum, row) => sum + row.amountStroops, 0)).toBe(
				100
			);
		});

		it('returns zero amounts when the total fee is zero or missing', () => {
			const config = {
				treasuryBps: 4000,
				creatorBps: 3000,
				lpPoolBps: 3000,
			};
			for (const total of [0, null, undefined, Number.NaN]) {
				const rows = computeFeeSplitRows(config, total);
				expect(rows.map(row => row.amountStroops)).toEqual([0, 0, 0]);
			}
		});

		it('returns no rows without a config', () => {
			expect(computeFeeSplitRows(null, 10 * STROOPS_PER_XLM)).toEqual([]);
		});

		it('always produces percentages that sum to 100', () => {
			const rows = computeFeeSplitRows(
				{ treasuryBps: 4321, creatorBps: 2791, lpPoolBps: 2888 },
				1_234_567
			);
			expect(rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100);
		});
	});
});
