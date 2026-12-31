import { describe, expect, it } from 'vitest';
import {
	computeSpotlightFeeBreakdown,
	findMyActiveSpotlightBid,
	isSpotlightBidOutbid,
} from '@/utils/spotlightAuction.utils';
import type { SpotlightBid } from '@/services/spotlightAuction.service';

function bid(overrides: Partial<SpotlightBid> = {}): SpotlightBid {
	return {
		id: 'bid-1',
		slotId: 'slot-1',
		slotLabel: 'Spotlight',
		amount: 10,
		status: 'leading',
		refundPending: 0,
		...overrides,
	};
}

describe('computeSpotlightFeeBreakdown (#1584)', () => {
	it('applies the reported fee rate', () => {
		expect(computeSpotlightFeeBreakdown(100, 250)).toEqual({
			amount: 100,
			feeBps: 250,
			fee: 2.5,
			total: 102.5,
		});
	});

	it('falls back to the default fee and clamps invalid amounts', () => {
		const breakdown = computeSpotlightFeeBreakdown(Number.NaN, null);
		expect(breakdown.feeBps).toBe(500);
		expect(breakdown.amount).toBe(0);
		expect(breakdown.total).toBe(0);
	});
});

describe('findMyActiveSpotlightBid / isSpotlightBidOutbid (#1584)', () => {
	it('returns the highest live bid, ignoring won bids', () => {
		expect(
			findMyActiveSpotlightBid([
				bid({ id: 'a', amount: 5 }),
				bid({ id: 'b', amount: 12, status: 'outbid' }),
				bid({ id: 'c', amount: 99, status: 'won' }),
			])?.id
		).toBe('b');
		expect(findMyActiveSpotlightBid([])).toBeNull();
	});

	it('detects outbid by status and by a higher highest bid', () => {
		expect(isSpotlightBidOutbid([bid({ status: 'outbid' })], 10)).toBe(true);
		expect(isSpotlightBidOutbid([bid({ amount: 10 })], 15)).toBe(true);
		expect(isSpotlightBidOutbid([bid({ amount: 10 })], 10)).toBe(false);
		expect(isSpotlightBidOutbid([], 15)).toBe(false);
	});
});
