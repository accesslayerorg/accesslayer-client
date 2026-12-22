import { describe, expect, it } from 'vitest';
import {
	formatCooldownClock,
	getCooldownRemainingSeconds,
	isActiveCooldown,
	walletCooldownToStatus,
} from '../tradeCooldown.utils';

describe('formatCooldownClock (#1653)', () => {
	it.each([
		[0, '00:00'],
		[-5, '00:00'],
		[Number.NaN, '00:00'],
		[7, '00:07'],
		[65, '01:05'],
		[599.9, '09:59'],
		[3599, '59:59'],
		[3600, '1:00:00'],
		[604800, '168:00:00'],
	])('formats %s seconds as %s', (input, expected) => {
		expect(formatCooldownClock(input)).toBe(expected);
	});
});

describe('walletCooldownToStatus (#1653)', () => {
	const receivedAtMs = 1_800_000_000_000;
	const nowSec = receivedAtMs / 1000;

	it('anchors remaining_seconds to the response time', () => {
		const status = walletCooldownToStatus(
			{ remaining_seconds: 90, cooldown_seconds: 300 },
			'key-1',
			receivedAtMs
		);
		expect(status).toEqual({
			creatorId: 'key-1',
			nextBuyAllowedAt: nowSec + 90,
			cooldownDurationSeconds: 300,
		});
		expect(getCooldownRemainingSeconds(status as never, nowSec + 30)).toBe(
			60
		);
	});

	it('rounds a fractional remainder up so the wait is never shortened', () => {
		const status = walletCooldownToStatus(
			{ remaining_seconds: 0.2 },
			'key-1',
			receivedAtMs
		);
		expect(status.nextBuyAllowedAt).toBe(nowSec + 1);
	});

	it.each([0, -3, null, undefined, Number.NaN])(
		'reports no cooldown for remaining_seconds=%s',
		remaining => {
			const status = walletCooldownToStatus(
				{ remaining_seconds: remaining, cooldown_seconds: 0 },
				'key-1',
				receivedAtMs
			);
			expect(status.nextBuyAllowedAt).toBeNull();
			expect(status.cooldownDurationSeconds).toBeNull();
			expect(isActiveCooldown(status, nowSec)).toBe(false);
		}
	);
});
