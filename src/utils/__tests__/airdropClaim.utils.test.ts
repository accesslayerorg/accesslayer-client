import { describe, expect, it } from 'vitest';
import {
	getClaimableAmount,
	isAirdropClaimable,
	isAirdropEligible,
	isAirdropExpired,
} from '../airdropClaim.utils';

const NOW = Date.parse('2026-06-01T00:00:00.000Z');

describe('isAirdropEligible', () => {
	it('is eligible when snapshot balance meets the minimum', () => {
		expect(
			isAirdropEligible({
				snapshotBalance: 3,
				minBalance: 2,
				userAllocation: 10,
			})
		).toBe(true);
	});

	it('is not eligible when snapshot balance is below the minimum', () => {
		expect(
			isAirdropEligible({
				snapshotBalance: 1,
				minBalance: 2,
				userAllocation: 10,
			})
		).toBe(false);
	});

	it('is not eligible when snapshot balance is zero', () => {
		expect(
			isAirdropEligible({
				snapshotBalance: 0,
				userAllocation: 10,
			})
		).toBe(false);
	});

	it('defaults the minimum balance to 1', () => {
		expect(
			isAirdropEligible({ snapshotBalance: 1, userAllocation: 10 })
		).toBe(true);
		expect(
			isAirdropEligible({ snapshotBalance: 0, userAllocation: 10 })
		).toBe(false);
	});

	it('prefers an explicit backend eligibility flag', () => {
		expect(
			isAirdropEligible({
				eligible: false,
				snapshotBalance: 100,
				userAllocation: 10,
			})
		).toBe(false);
		expect(
			isAirdropEligible({
				eligible: true,
				snapshotBalance: 0,
				userAllocation: 0,
			})
		).toBe(true);
	});

	it('falls back to the allocation when no snapshot balance is present', () => {
		expect(isAirdropEligible({ userAllocation: 5 })).toBe(true);
		expect(isAirdropEligible({ userAllocation: 0 })).toBe(false);
	});
});

describe('getClaimableAmount', () => {
	it('returns the explicit claimable amount when provided', () => {
		expect(
			getClaimableAmount({ claimableAmount: 42, userAllocation: 10 })
		).toBe(42);
	});

	it('falls back to the allocation and clamps invalid values', () => {
		expect(getClaimableAmount({ userAllocation: 25 })).toBe(25);
		expect(getClaimableAmount({ userAllocation: Number.NaN })).toBe(0);
		expect(getClaimableAmount({ userAllocation: -3 })).toBe(0);
	});
});

describe('isAirdropExpired', () => {
	it('is expired when the deadline has passed', () => {
		expect(
			isAirdropExpired({ expiresAt: '2026-05-01T00:00:00.000Z' }, NOW)
		).toBe(true);
	});

	it('is not expired when the deadline is in the future', () => {
		expect(
			isAirdropExpired({ expiresAt: '2026-07-01T00:00:00.000Z' }, NOW)
		).toBe(false);
	});

	it('is not expired when there is no deadline', () => {
		expect(isAirdropExpired({}, NOW)).toBe(false);
	});

	it('respects an explicit expired flag', () => {
		expect(isAirdropExpired({ expired: true }, NOW)).toBe(true);
	});
});

describe('isAirdropClaimable', () => {
	const base = {
		claimed: false,
		snapshotBalance: 2,
		userAllocation: 10,
	};

	it('is claimable when unclaimed, eligible, and not expired', () => {
		expect(
			isAirdropClaimable({ ...base, expiresAt: '2026-07-01T00:00:00.000Z' }, NOW)
		).toBe(true);
	});

	it('is not claimable when already claimed', () => {
		expect(isAirdropClaimable({ ...base, claimed: true }, NOW)).toBe(false);
	});

	it('is not claimable when not eligible', () => {
		expect(
			isAirdropClaimable({ ...base, snapshotBalance: 0 }, NOW)
		).toBe(false);
	});

	it('is not claimable when expired', () => {
		expect(
			isAirdropClaimable(
				{ ...base, expiresAt: '2026-05-01T00:00:00.000Z' },
				NOW
			)
		).toBe(false);
	});
});
