import type { Course, KeyBuybackInfo } from '@/services/course.service';
import type { WalletActivityTrade } from '@/services/walletActivity.service';
import type { Vote } from '@/types/governance';
import type { HeldKeyPosition } from '@/utils/portfolioValue.utils';
import type { SoulboundBadge, AwardBadgeParams } from '@/types/badge.types';
import type { EarningsStream } from '@/types/stream';
import type { KeySubscription } from '@/types/keySubscription';
import type { OtcTrade, CreateOtcTradeParams } from '@/types/otc';

export const TEST_WALLET_ADDRESS =
	'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

export const TEST_CREATOR_ADDRESS =
	'GA7QW3L7Y54N4P5O3G6J8K9L0M1N2P3Q4R5S6T7U8V9W0X1Y2Z3A4B5C';

/** Valid Soroban contract id used when a test needs a C... address. */
export const TEST_CONTRACT_ADDRESS =
	'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

/** Valid Stellar G... address that passes StrKey validation. */
export const TEST_STELLAR_ADDRESS =
	'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';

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
		buybackPriceStroops: 2_600_000,
		expiryDate: '2026-12-31T23:59:59.000Z',
		terms: 'Guaranteed buyback settlement terms.',
		isActive: true,
		...overrides,
	};
}

export function buildSoulboundBadge(
	overrides: Partial<SoulboundBadge> = {}
): SoulboundBadge {
	return {
		id: 'badge-1',
		badgeType: 'early_contributor',
		name: 'Early Contributor',
		description: 'Awarded for early participation.',
		recipient: TEST_STELLAR_ADDRESS,
		issuer: TEST_WALLET_ADDRESS,
		awardedAt: '2026-01-15T10:00:00.000Z',
		nonTransferable: true,
		...overrides,
	};
}

export function buildAwardBadgeParams(
	overrides: Partial<AwardBadgeParams> = {}
): AwardBadgeParams {
	return {
		recipient: TEST_STELLAR_ADDRESS,
		badgeType: 'early_contributor',
		name: 'Early Contributor',
		description: 'Awarded for early participation.',
		...overrides,
	};
}

export function buildEarningsStream(
	overrides: Partial<EarningsStream> = {}
): EarningsStream {
	const now = Date.now();
	const oneDay = 24 * 60 * 60 * 1000;
	return {
		id: 'stream-test',
		creatorAddress: TEST_STELLAR_ADDRESS,
		keyId: 'key-1',
		keySymbol: 'KEY',
		keyName: 'Keyholder Stream',
		fundedAmount: 1000,
		withdrawnAmount: 0,
		ratePerSecond: 0.001,
		startTime: now - 10 * oneDay,
		stopTime: now + 10 * oneDay,
		lastWithdrawalTime: now - oneDay,
		isPaused: false,
		withdrawals: [],
		...overrides,
	};
}

export function buildKeySubscription(
	overrides: Partial<KeySubscription> = {}
): KeySubscription {
	return {
		id: 'sub-1',
		creatorId: TEST_CONTRACT_ADDRESS,
		investorAddress: TEST_STELLAR_ADDRESS,
		amountXlm: 10,
		interval: 'monthly',
		intervalSeconds: 2_592_000,
		nextExecutionAt: '2026-02-01T00:00:00.000Z',
		totalInvestedXlm: 10,
		status: 'active',
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z',
		...overrides,
	};
}

export function buildOtcTrade(overrides: Partial<OtcTrade> = {}): OtcTrade {
	return {
		id: 'otc-1',
		seller: TEST_STELLAR_ADDRESS,
		buyer: TEST_WALLET_ADDRESS,
		arbiter: 'GARBITERADDRESS000000000000000000000000000000000000000001',
		keyId: TEST_CONTRACT_ADDRESS,
		quantity: 2n,
		priceStroops: 5_000_000n,
		arbiterFeeStroops: 250_000n,
		sellerFunded: false,
		buyerFunded: false,
		status: 'open',
		expiresAt: 1_900_000_000,
		...overrides,
	};
}

export function buildCreateOtcTradeParams(
	overrides: Partial<CreateOtcTradeParams> = {}
): CreateOtcTradeParams {
	return {
		counterparty: TEST_WALLET_ADDRESS,
		keyId: TEST_CONTRACT_ADDRESS,
		quantity: 2n,
		priceStroops: 5_000_000n,
		arbiter: 'GARBITERADDRESS000000000000000000000000000000000000000001',
		expiresAt: 1_900_000_000,
		...overrides,
	};
}
