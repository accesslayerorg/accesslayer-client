import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
	parseWhitelistInput,
	validateKeyDetailsStep,
	EMPTY_KEY_FACTORY_DRAFT,
} from '@/utils/keyFactory.utils';
import {
	parseDiscoveryFilters,
	countActiveDiscoveryFilters,
	EMPTY_DISCOVERY_FILTERS,
} from '@/utils/advancedSearch.utils';
import {
	computeBundleSavingsStroops,
	computeBundleDiscountPercent,
} from '@/utils/bundlePurchase.utils';
import { compareOracleToSpot, isOraclePriceStale } from '@/utils/oraclePrice.utils';
import { validateTriggerPrice, calculatePriceDistance } from '@/utils/triggers.utils';
import {
	calculateBreakEvenPrice,
	calculateMaxPosition,
} from '@/utils/positionCalculator.utils';

vi.mock('html2canvas', () => ({
	default: vi.fn(async () => {
		const canvas = document.createElement('canvas');
		canvas.width = 100;
		canvas.height = 50;
		canvas.toBlob = (cb: BlobCallback) => cb(new Blob(['png'], { type: 'image/png' }));
		return canvas;
	}),
}));

describe('issue 1602 calculation utilities', () => {
	it('parses whitelist addresses and reports invalid or duplicate values', () => {
		const valid = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
		const result = parseWhitelistInput(`${valid}\nnot-an-address\n${valid}`);
		expect(result.addresses).toEqual([valid]);
		expect(result.invalid).toContain('not-an-address');
		expect(result.duplicates.length).toBeGreaterThan(0);
	});

	it('rejects an empty key factory name', () => {
		const result = validateKeyDetailsStep({ ...EMPTY_KEY_FACTORY_DRAFT, name: '' });
		expect(result.isValid).toBe(false);
		expect(result.errors.name).toBeTruthy();
	});

	it('parses discovery filters and ignores malformed numbers', () => {
		const filters = parseDiscoveryFilters(
			new URLSearchParams('min_price=1.5&max_price=nope&fee_tier=premium')
		);
		expect(filters.minPrice).toBe(1.5);
		expect(filters.maxPrice).toBeUndefined();
		expect(filters.feeTier).toBe('premium');
		expect(countActiveDiscoveryFilters(EMPTY_DISCOVERY_FILTERS)).toBe(0);
	});

	it('computes bundle savings and handles empty or inverted prices', () => {
		expect(computeBundleSavingsStroops(100, 70)).toBe(30);
		expect(computeBundleSavingsStroops(50, 80)).toBe(0);
		expect(computeBundleDiscountPercent(30, 100)).toBe(30);
		expect(computeBundleDiscountPercent(0, 0)).toBe(0);
	});

	it('compares oracle and spot prices and flags stale feeds', () => {
		const comparison = compareOracleToSpot({
			oraclePriceStroops: 12_000_000,
			spotPriceStroops: 10_000_000,
		});
		expect(comparison.hasComparison).toBe(true);
		expect(comparison.direction).toBe('above');
		expect(comparison.exceedsThreshold).toBe(true);

		const missing = compareOracleToSpot({ oraclePriceStroops: null, spotPriceStroops: 10 });
		expect(missing.hasComparison).toBe(false);

		expect(isOraclePriceStale(null).isStale).toBe(true);
		expect(
			isOraclePriceStale(Date.now(), { now: Date.now(), maxAgeMs: 60_000 }).isStale
		).toBe(false);
	});

	it('validates trigger prices and rejects inverted take-profit values', () => {
		expect(validateTriggerPrice(12, 10, 'take-profit').valid).toBe(true);
		expect(validateTriggerPrice(9, 10, 'take-profit').valid).toBe(false);
		expect(validateTriggerPrice(8, 10, 'stop-loss').valid).toBe(true);
		expect(calculatePriceDistance(12, 10)).toBeGreaterThan(0);
	});

	it('rejects non-finite trigger prices', () => {
		expect(validateTriggerPrice(Number.NaN, 10, 'take-profit').valid).toBe(false);
		expect(validateTriggerPrice(Number.NaN, 10, 'stop-loss').valid).toBe(false);
		expect(validateTriggerPrice(Number.POSITIVE_INFINITY, 10, 'take-profit').valid).toBe(false);
		expect(validateTriggerPrice(Number.NEGATIVE_INFINITY, 10, 'stop-loss').valid).toBe(false);
	});

	it('calculates break-even and max position with boundary stops', () => {
		expect(calculateBreakEvenPrice(100, 0.01, 0.02)).toBeCloseTo(103);
		expect(calculateMaxPosition(1000, 2, 90, 100)).toBeCloseTo(2);
		expect(calculateMaxPosition(1000, 2, 110, 100)).toBe(0);
	});
});

describe('exportChartPng', () => {
	beforeEach(() => {
		HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
			drawImage: vi.fn(),
			fillRect: vi.fn(),
			fillText: vi.fn(),
			beginPath: vi.fn(),
			moveTo: vi.fn(),
			lineTo: vi.fn(),
			stroke: vi.fn(),
			measureText: vi.fn(() => ({ width: 10 })),
		})) as never;
		HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
			cb(new Blob(['png'], { type: 'image/png' }));
		};
	});

	it('renders a PNG blob from a chart element', async () => {
		const { exportChartPngBlob } = await import('@/utils/exportChartPng');
		const element = document.createElement('div');
		Object.defineProperty(element, 'clientWidth', { value: 320 });
		Object.defineProperty(element, 'clientHeight', { value: 180 });
		const blob = await exportChartPngBlob({ element, title: 'Price', theme: 'dark' });
		expect(blob).toBeInstanceOf(Blob);
	});
});
