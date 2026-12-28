import { describe, expect, it } from 'vitest';
import {
	DEFAULT_MAX_PARITY_DEVIATION_BPS,
	MAX_BPS,
	computeSwapParity,
	formatParityDeviationPercent,
	resolveMaxParityDeviationBps,
} from '../swapParity.utils';

/** Stellar amounts are denominated in stroops: 1 XLM = 10,000,000 stroops. */
const STROOPS_PER_XLM = 10_000_000;

/** Both keys trade at 1 XLM, so the amounts alone drive the parity. */
const offeredKey = { priceStroops: STROOPS_PER_XLM };
const desiredKey = { priceStroops: STROOPS_PER_XLM };

describe('resolveMaxParityDeviationBps', () => {
	it('falls back to the 500 bps default when unset or invalid', () => {
		expect(resolveMaxParityDeviationBps()).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
		expect(resolveMaxParityDeviationBps(null)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
		expect(resolveMaxParityDeviationBps(Number.NaN)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
		expect(resolveMaxParityDeviationBps(-1)).toBe(
			DEFAULT_MAX_PARITY_DEVIATION_BPS
		);
	});

	it('rounds and clamps a configured tolerance', () => {
		expect(resolveMaxParityDeviationBps(250.4)).toBe(250);
		expect(resolveMaxParityDeviationBps(50_000)).toBe(MAX_BPS);
		expect(resolveMaxParityDeviationBps(0)).toBe(0);
	});
});

describe('computeSwapParity', () => {
	it('treats equal-value legs as at par', () => {
		const parity = computeSwapParity({
			offeredAmount: 2,
			desiredAmount: 2,
			offeredKey,
			desiredKey,
		});

		expect(parity.isComputable).toBe(true);
		expect(parity.offeredValueStroops).toBe(2 * STROOPS_PER_XLM);
		expect(parity.desiredValueStroops).toBe(2 * STROOPS_PER_XLM);
		expect(parity.deviationBps).toBe(0);
		expect(parity.favoredSide).toBe('even');
		expect(parity.exceedsTolerance).toBe(false);
		// Exactly at the tolerance is still allowed.
		expect(parity.maxDeviationBps).toBe(DEFAULT_MAX_PARITY_DEVIATION_BPS);
	});

	it('measures deviation against the lower-valued leg', () => {
		// 2 keys offered (2 XLM) against 1 key wanted (1 XLM): 100% shortfall.
		const parity = computeSwapParity({
			offeredAmount: 2,
			desiredAmount: 1,
			offeredKey,
			desiredKey,
		});

		expect(parity.deviationBps).toBe(MAX_BPS);
		expect(parity.favoredSide).toBe('offered');
		expect(parity.exceedsTolerance).toBe(true);
	});

	it('flags the wanted side when the proposer receives more value', () => {
		const parity = computeSwapParity({
			offeredAmount: 1,
			desiredAmount: 2,
			offeredKey,
			desiredKey,
		});

		expect(parity.favoredSide).toBe('wanted');
		expect(parity.deviationBps).toBe(MAX_BPS);
	});

	it('prices each key from its own price', () => {
		// 2 keys at 1 XLM offered against 1 key at 2 XLM wanted is at par.
		const parity = computeSwapParity({
			offeredAmount: 2,
			desiredAmount: 1,
			offeredKey,
			desiredKey: { priceStroops: 2 * STROOPS_PER_XLM },
		});

		expect(parity.deviationBps).toBe(0);
		expect(parity.exceedsTolerance).toBe(false);
	});

	it('honours the configured tolerance boundary', () => {
		// 1.04 keys for 1 key is a 4% deviation: inside 500 bps, outside 100 bps.
		const input = {
			offeredAmount: 1.04,
			desiredAmount: 1,
			offeredKey,
			desiredKey,
		};
		const lenient = computeSwapParity({ ...input, maxDeviationBps: 500 });
		const strict = computeSwapParity({ ...input, maxDeviationBps: 100 });

		expect(lenient.deviationBps).toBe(400);
		expect(lenient.exceedsTolerance).toBe(false);
		expect(strict.exceedsTolerance).toBe(true);
	});

	it('falls back to the legacy `price` field when stroops are absent', () => {
		const parity = computeSwapParity({
			offeredAmount: 1,
			desiredAmount: 1,
			offeredKey: { price: 2 },
			desiredKey: { price: 2 },
		});

		expect(parity.isComputable).toBe(true);
		expect(parity.deviationBps).toBe(0);
	});

	it.each([
		['a zero offer', 0, 1],
		['a zero ask', 1, 0],
		['a negative offer', -1, 1],
		['a non-finite ask', 1, Number.POSITIVE_INFINITY],
	])('is not computable for %s', (_label, offeredAmount, desiredAmount) => {
		const parity = computeSwapParity({
			offeredAmount,
			desiredAmount,
			offeredKey,
			desiredKey,
		});

		expect(parity.isComputable).toBe(false);
		expect(parity.deviationBps).toBeNull();
		expect(parity.exceedsTolerance).toBe(false);
		expect(parity.favoredSide).toBeNull();
	});

	it('is not computable when a key cannot be priced', () => {
		const parity = computeSwapParity({
			offeredAmount: 1,
			desiredAmount: 1,
			offeredKey,
			desiredKey: null,
		});

		expect(parity.isComputable).toBe(false);
	});
});

describe('formatParityDeviationPercent', () => {
	it('formats basis points as a two-decimal percentage', () => {
		expect(formatParityDeviationPercent(500)).toBe('5.00%');
		expect(formatParityDeviationPercent(MAX_BPS)).toBe('100.00%');
		expect(formatParityDeviationPercent(0)).toBe('0.00%');
	});

	it('returns n/a for a missing deviation', () => {
		expect(formatParityDeviationPercent(null)).toBe('n/a');
		expect(formatParityDeviationPercent(Number.NaN)).toBe('n/a');
	});
});
