import { describe, expect, it } from 'vitest';
import {
	getUpgradeTimelockRemainingMs,
	isUpgradeTimelockElapsed,
	sortUpgradeHistoryNewestFirst,
	validateImplementationAddress,
} from '../keyUpgradeProxy.utils';

const CURRENT = 'CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526';
const NEXT = 'CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ';
const NOW = Date.parse('2026-12-21T12:00:00Z');

describe('upgrade timelock', () => {
	const pending = { timelockExpiry: '2026-12-21T13:00:00Z' };

	it('reports the exact time left before expiry', () => {
		expect(getUpgradeTimelockRemainingMs(pending, NOW)).toBe(3_600_000);
		expect(isUpgradeTimelockElapsed(pending, NOW)).toBe(false);
	});

	it('unlocks exactly at expiry and stays unlocked after', () => {
		const expiry = Date.parse(pending.timelockExpiry);
		expect(isUpgradeTimelockElapsed(pending, expiry - 1)).toBe(false);
		expect(isUpgradeTimelockElapsed(pending, expiry)).toBe(true);
		expect(getUpgradeTimelockRemainingMs(pending, expiry + 5_000)).toBe(0);
	});

	it('never unlocks for a missing or unparseable expiry', () => {
		expect(isUpgradeTimelockElapsed(null, NOW)).toBe(false);
		expect(isUpgradeTimelockElapsed({ timelockExpiry: 'soon' }, NOW)).toBe(false);
	});
});

describe('sortUpgradeHistoryNewestFirst', () => {
	it('orders entries newest first without mutating the input', () => {
		const history = [
			{ id: 'a', fromImplementation: 'x', toImplementation: 'y', executedAt: '2026-01-01T00:00:00Z' },
			{ id: 'c', fromImplementation: 'x', toImplementation: 'y', executedAt: 'not a date' },
			{ id: 'b', fromImplementation: 'x', toImplementation: 'y', executedAt: '2026-06-01T00:00:00Z' },
		];
		expect(sortUpgradeHistoryNewestFirst(history).map(e => e.id)).toEqual(['b', 'a', 'c']);
		expect(history.map(e => e.id)).toEqual(['a', 'c', 'b']);
	});
});

describe('validateImplementationAddress', () => {
	it('accepts a contract address that differs from the current one', () => {
		expect(validateImplementationAddress(` ${NEXT} `, CURRENT)).toBeNull();
	});

	it('rejects empty, non-contract and unchanged addresses', () => {
		expect(validateImplementationAddress('  ', CURRENT)).toBe('required');
		expect(
			validateImplementationAddress('GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7', CURRENT)
		).toBe('invalid');
		expect(validateImplementationAddress('C123', CURRENT)).toBe('invalid');
		expect(validateImplementationAddress(CURRENT, CURRENT)).toBe('same-as-current');
	});
});
