import type { Course, KeyBuybackInfo } from '@/services/course.service';
import type { WalletActivityTrade } from '@/services/walletActivity.service';
import type { Vote } from '@/types/governance';
import type { HeldKeyPosition } from '@/utils/portfolioValue.utils';

export const TEST_WALLET_ADDRESS =
	'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

export const TEST_CREATOR_ADDRESS =
	'GA7QW3L7Y54N4P5O3G6J8K9L0M1N2P3Q4R5S6T7U8V9W0X1Y2Z3A4B5C';

export function buildCreator(overrides: Partial<Course> = {}): Course {
	return {
		id: 'creator-1',
		title: 'Creator One',
		description: 'Creator key used in tests',
		price: 1,
		priceStroops: 10_000_000,
		creatorShareSupply: 100,
		instructorId: 'creator-1',
		category: 'Art',
		level: 'BEGINNER',
		isVerified: true,
		change24h: 0,
		volume24h: 0,
		...overrides,
	};
}

export function buildHeldKeyPosition(
	overrides: Partial<HeldKeyPosition> = {}
): HeldKeyPosition {
	return {
		creatorId: 'creator-1',
		quantity: 1,
		price: 1,
		priceStroops: 10_000_000,
		pending: false,
		...overrides,
	};
}

export function buildWalletActivityTrade(
	overrides: Partial<WalletActivityTrade> = {}
): WalletActivityTrade {
	return {
		id: 'activity-1',
		type: 'buy',
		creatorId: 'creator-1',
		creatorHandle: 'Creator One',
		amount: 1,
		price: 1,
		timestamp: Date.parse('2026-01-01T12:00:00.000Z'),
		txHash:
			'0x1111111111111111111111111111111111111111111111111111111111111111',
		status: 'completed',
		...overrides,
	};
}

export function buildProposalVote(overrides: Partial<Vote> = {}): Vote {
	return {
		id: 'vote-1',
		voter: '0xabc0000000000000000000000000000000000001',
		direction: 'for',
		weight: 1,
		timestamp: '2026-01-01T12:00:00.000Z',
		...overrides,
	};
}

export function buildKeyBuybackInfo(
	overrides: Partial<KeyBuybackInfo> = {}
): KeyBuybackInfo {
	return {
		keyId: 'creator-1',
		deprecated: true,
		buybackPriceStroops: 2_500_000,
		expiryDate: '2026-12-31T23:59:59.000Z',
		terms: 'Guaranteed buyback settlement terms.',
		isActive: true,
		...overrides,
	};
}
