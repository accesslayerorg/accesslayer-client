import { describe, expect, it } from 'vitest';
import {
	buildCreator,
	buildHeldKeyPosition,
	buildKeyBuybackInfo,
	buildProposalVote,
	buildWalletActivityTrade,
	TEST_WALLET_ADDRESS,
} from '@/test/builders';

describe('domain test builders (#1539)', () => {
	it('builds a creator with defaults and overrides', () => {
		const creator = buildCreator({ id: 'creator-7', title: 'Maya Lin' });

		expect(creator.id).toBe('creator-7');
		expect(creator.title).toBe('Maya Lin');
		expect(creator.priceStroops).toBeGreaterThan(0);
		expect(creator.level).toBe('BEGINNER');
	});

	it('builds a held key position with overrides', () => {
		const position = buildHeldKeyPosition({
			creatorId: 'creator-2',
			quantity: 3,
		});

		expect(position.creatorId).toBe('creator-2');
		expect(position.quantity).toBe(3);
		expect(position.pending).toBe(false);
	});

	it('builds wallet activity trades with overrides', () => {
		const trade = buildWalletActivityTrade({
			type: 'sell',
			amount: 2,
			status: 'pending',
		});

		expect(trade.type).toBe('sell');
		expect(trade.amount).toBe(2);
		expect(trade.status).toBe('pending');
		expect(trade.txHash).toMatch(/^0x/);
	});

	it('builds proposal votes with overrides', () => {
		const vote = buildProposalVote({
			direction: 'against',
			weight: 12.5,
		});

		expect(vote.direction).toBe('against');
		expect(vote.weight).toBe(12.5);
		expect(vote.voter).toMatch(/^0x/);
	});

	it('builds key buyback info with overrides', () => {
		const info = buildKeyBuybackInfo({
			keyId: 'creator-3',
			buybackPriceStroops: 3_000_000,
		});

		expect(info.keyId).toBe('creator-3');
		expect(info.buybackPriceStroops).toBe(3_000_000);
		expect(info.deprecated).toBe(true);
	});

	it('exposes a reusable Stellar test wallet address', () => {
		expect(TEST_WALLET_ADDRESS).toMatch(/^G[A-Z2-7]{55}$/);
	});
});
