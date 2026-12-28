import { describe, expect, it } from 'vitest';
import {
	BPS_DENOMINATOR,
	DEFAULT_MAX_PARITY_DEVIATION_BPS,
	computeSwapParity,
	formatDeviationPercent,
	normalizeToleranceBps,
} from '../swapParity.utils';

const ONE_XLM = 10_000_000;

describe('computeSwapParity (#1650)', () => {
	it('reports zero deviation for equal legs', () => {
		const result = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 2,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 2,
		});

		expect(result.isComputable).toBe(true);
		expect(result.offeredValueStroops).toBe(2 * ONE_XLM);
		expect(result.desiredValueStroops).toBe(2 * ONE_XLM);
		expect(result.deviationBps).toBe(0);
		expect(result.deviationPercent).toBe(0);
		expect(result.exceedsTolerance).toBe(false);
	});

	it('scales each leg by its own price and quantity', () => {
		// 3 units at 2 XLM = 6 XLM offered, 1 unit at 6 XLM = 6 XLM wanted.
		const result = computeSwapParity({
			offeredPriceStroops: 2 * ONE_XLM,
			offeredAmount: 3,
			desiredPriceStroops: 6 * ONE_XLM,
			desiredAmount: 1,
		});

		expect(result.offeredValueStroops).toBe(6 * ONE_XLM);
		expect(result.desiredValueStroops).toBe(6 * ONE_XLM);
		expect(result.deviationBps).toBe(0);
	});

	it('reports a positive deviation when asking for more value than offered', () => {
		const result = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 100,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 103,
		});

		expect(result.deviationBps).toBe(300);
		expect(result.deviationPercent).toBe(3);
		expect(result.deviationBps).toBeGreaterThan(0);
		expect(result.exceedsTolerance).toBe(false);
	});

	it('reports a negative deviation when offering more value than asked', () => {
		const result = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 100,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 97,
		});

		expect(result.deviationBps).toBe(-300);
		expect(result.absoluteDeviationBps).toBe(300);
		expect(result.deviationPercent).toBe(3);
	});

	it('treats the tolerance boundary as inside tolerance', () => {
		const atBoundary = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 100,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 105,
			maxDeviationBps: 500,
		});

		expect(atBoundary.deviationBps).toBe(500);
		expect(atBoundary.exceedsTolerance).toBe(false);
	});

	it('blocks submission just past the tolerance boundary', () => {
		const past = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 100,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 106,
			maxDeviationBps: 500,
		});

		expect(past.deviationBps).toBe(600);
		expect(past.exceedsTolerance).toBe(true);
		expect(past.toleranceBps).toBe(500);
		expect(past.tolerancePercent).toBe(5);
	});

	it('rounds half-up so boundaries are stable', () => {
		// 1/200 of 10_000 bps = 50 bps exactly.
		const exact = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 200,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 201,
		});

		expect(exact.absoluteDeviationBps).toBe(50);
	});

	it('is not computable until both legs have prices and positive amounts', () => {
		const missingDesiredPrice = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 1,
			desiredPriceStroops: 0,
			desiredAmount: 1,
		});
		const zeroAmount = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 0,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 1,
		});

		expect(missingDesiredPrice.isComputable).toBe(false);
		expect(missingDesiredPrice.exceedsTolerance).toBe(false);
		expect(zeroAmount.isComputable).toBe(false);
	});

	it('uses the default tolerance when none is supplied', () => {
		const result = computeSwapParity({
			offeredPriceStroops: ONE_XLM,
			offeredAmount: 1,
			desiredPriceStroops: ONE_XLM,
			desiredAmount: 1,
		});

		expect(result.toleranceBps).toBe(DEFAULT_MAX_PARITY_DEVIATION_BPS);
	});
});

describe('normalizeToleranceBps', () => {
	it('falls back to the default for missing or invalid values', () => {
		expect(normalizeToleranceBps(undefined)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
		expect(normalizeToleranceBps(null)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
		expect(normalizeToleranceBps(-5)).toBe(DEFAULT_MAX_PARITY_DEVIATION_BPS);
		expect(normalizeToleranceBps(Number.NaN)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
	});

	it('rounds and clamps at 100%', () => {
		expect(normalizeToleranceBps(250.6)).toBe(251);
		expect(normalizeToleranceBps(BPS_DENOMINATOR * 2)).toBe(BPS_DENOMINATOR);
	});
});

describe('formatDeviationPercent', () => {
	it('formats to two decimals without a sign', () => {
		expect(formatDeviationPercent(3.25)).toBe('3.25%');
		expect(formatDeviationPercent(-3.25)).toBe('3.25%');
		expect(formatDeviationPercent(0)).toBe('0.00%');
	});
});
