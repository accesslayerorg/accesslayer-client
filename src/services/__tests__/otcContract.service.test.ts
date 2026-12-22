import { describe, expect, it } from 'vitest';
import {
	calculateArbiterFeeStroops,
	createOtcContractService,
	deriveTradeStatus,
	isValidWalletAddress,
	OtcContractService,
} from '../otcContract.service';
import type { OtcTrade } from '@/types/otc';
import {
	buildCreateOtcTradeParams,
	buildOtcTrade,
	TEST_STELLAR_ADDRESS,
	TEST_WALLET_ADDRESS,
} from '@/test/builders';

const SELLER = TEST_STELLAR_ADDRESS;
const BUYER = TEST_WALLET_ADDRESS;
const ARBITER = 'GARBITERADDRESS000000000000000000000000000000000000000001';
const OTHER = 'GOTHERADDRESS00000000000000000000000000000000000000000002';

function setup(store = new Map<string, OtcTrade>()) {
	const service = new OtcContractService(undefined, undefined, store);
	return { service, store };
}

describe('otcContract helpers', () => {
	it('validates Stellar and EVM wallet addresses', () => {
		expect(isValidWalletAddress(TEST_STELLAR_ADDRESS)).toBe(true);
		expect(
			isValidWalletAddress('0xAbCdEf0123456789aBCdEF0123456789AbCdEf01')
		).toBe(true);
		expect(isValidWalletAddress(`  ${TEST_WALLET_ADDRESS}  `)).toBe(true);
		expect(isValidWalletAddress('')).toBe(false);
		expect(isValidWalletAddress('G123')).toBe(false);
		expect(isValidWalletAddress('0x1234')).toBe(false);
		expect(
			isValidWalletAddress('0xZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ')
		).toBe(false);
	});

	it('calculates the arbiter fee in stroops, rounded down', () => {
		expect(calculateArbiterFeeStroops(0n)).toBe(0n);
		expect(calculateArbiterFeeStroops(-100n)).toBe(0n);
		expect(calculateArbiterFeeStroops(10_000_000n)).toBe(250_000n);
		expect(calculateArbiterFeeStroops(10_000_000n, 100n)).toBe(100_000n);
		expect(calculateArbiterFeeStroops(3n)).toBe(0n);
	});

	describe('deriveTradeStatus', () => {
		it('keeps final statuses unchanged', () => {
			const refunded = buildOtcTrade({ status: 'refunded' });
			const resolved = buildOtcTrade({ status: 'resolved' });
			expect(deriveTradeStatus(refunded, 1)).toBe(refunded);
			expect(deriveTradeStatus(resolved, 1)).toBe(resolved);
		});

		it('keeps disputed trades disputed', () => {
			expect(
				deriveTradeStatus(buildOtcTrade({ status: 'disputed' }), 1).status
			).toBe('disputed');
			expect(
				deriveTradeStatus(
					buildOtcTrade({ disputeReason: 'Missing key', expiresAt: 1 }),
					100
				).status
			).toBe('disputed');
		});

		it('settles once both sides have funded', () => {
			const settled = deriveTradeStatus(
				buildOtcTrade({
					sellerFunded: true,
					buyerFunded: true,
					expiresAt: 1,
				}),
				100
			);
			expect(settled.status).toBe('settled');
		});

		it('expires unfunded trades after the deadline', () => {
			expect(
				deriveTradeStatus(buildOtcTrade({ expiresAt: 100 }), 100).status
			).toBe('expired');
		});

		it('reports partial funding before expiry', () => {
			expect(
				deriveTradeStatus(
					buildOtcTrade({ sellerFunded: true, expiresAt: 100 }),
					50
				).status
			).toBe('seller_funded');
			expect(
				deriveTradeStatus(
					buildOtcTrade({ buyerFunded: true, expiresAt: 100 }),
					50
				).status
			).toBe('buyer_funded');
			expect(
				deriveTradeStatus(buildOtcTrade({ expiresAt: 100 }), 50).status
			).toBe('open');
		});

		it('does not mutate the input trade', () => {
			const trade = buildOtcTrade({ expiresAt: 100 });
			const result = deriveTradeStatus(trade, 200);
			expect(trade.status).toBe('open');
			expect(result).not.toBe(trade);
		});
	});
});

describe('OtcContractService', () => {
	describe('openTrade', () => {
		it('creates an open trade with the arbiter fee applied', async () => {
			const { service } = setup();
			const params = buildCreateOtcTradeParams({
				quantity: 2n,
				priceStroops: 5_000_000n,
				expiresAt: 2_000_000_000,
			});

			const trade = await service.openTrade(SELLER, params);

			expect(trade).toMatchObject({
				id: expect.stringMatching(/^otc-\d+$/),
				seller: SELLER,
				buyer: BUYER,
				arbiter: ARBITER,
				keyId: params.keyId,
				quantity: 2n,
				priceStroops: 5_000_000n,
				arbiterFeeStroops: 250_000n,
				sellerFunded: false,
				buyerFunded: false,
				status: 'open',
				expiresAt: 2_000_000_000,
			});
		});

		it('stores the trade and immediately expires it when the deadline passed', async () => {
			const { service } = setup();

			const trade = await service.openTrade(
				SELLER,
				buildCreateOtcTradeParams({ expiresAt: 1 })
			);

			expect(trade.status).toBe('expired');
			await expect(service.getTrade(trade.id, 2)).resolves.toEqual(trade);
		});
	});

	describe('getTrade', () => {
		it('returns undefined for an unknown trade', async () => {
			const { service } = setup();
			await expect(service.getTrade('otc-missing')).resolves.toBeUndefined();
		});

		it('derives the status for the supplied time and stores it', async () => {
			const trade = buildOtcTrade({ expiresAt: 100 });
			const store = new Map([[trade.id, trade]]);
			const { service } = setup(store);

			const result = await service.getTrade(trade.id, 101);

			expect(result?.status).toBe('expired');
			expect(store.get(trade.id)?.status).toBe('expired');
		});
	});

	describe('listTradesForAddress', () => {
		it('returns trades where the address is seller, buyer or arbiter', async () => {
			const sellerTrade = buildOtcTrade({
				id: 't-seller',
				seller: SELLER,
				buyer: OTHER,
				arbiter: ARBITER,
				expiresAt: 100,
			});
			const buyerTrade = buildOtcTrade({
				id: 't-buyer',
				seller: OTHER,
				buyer: BUYER,
				arbiter: ARBITER,
				expiresAt: 100,
			});
			const arbiterTrade = buildOtcTrade({
				id: 't-arbiter',
				seller: OTHER,
				buyer: OTHER,
				arbiter: ARBITER,
				expiresAt: 100,
			});
			const unrelatedTrade = buildOtcTrade({
				id: 't-other',
				seller: OTHER,
				buyer: OTHER,
				arbiter: OTHER,
				expiresAt: 100,
			});
			const store = new Map<string, OtcTrade>([
				[sellerTrade.id, sellerTrade],
				[buyerTrade.id, buyerTrade],
				[arbiterTrade.id, arbiterTrade],
				[unrelatedTrade.id, unrelatedTrade],
			]);
			const { service } = setup(store);

			const byArbiter = await service.listTradesForAddress(ARBITER, 50);
			expect(byArbiter.map(trade => trade.id)).toEqual([
				't-seller',
				't-buyer',
				't-arbiter',
			]);

			const byBuyer = await service.listTradesForAddress(BUYER, 50);
			expect(byBuyer.map(trade => trade.id)).toEqual(['t-buyer']);
		});

		it('matches EVM addresses without regard to case and refreshes statuses', async () => {
			const seller = '0xAbCdEf0123456789aBCdEF0123456789AbCdEf01';
			const trade = buildOtcTrade({
				id: 't-evm',
				seller,
				buyer: OTHER,
				arbiter: OTHER,
				expiresAt: 100,
			});
			const store = new Map([[trade.id, trade]]);
			const { service } = setup(store);

			const result = await service.listTradesForAddress(
				seller.toLowerCase(),
				100
			);

			expect(result).toHaveLength(1);
			expect(result[0].status).toBe('expired');
			expect(store.get('t-evm')?.status).toBe('expired');
		});
	});

	describe('fundAsSeller', () => {
		it('marks the seller as funded', async () => {
			const trade = buildOtcTrade({ expiresAt: 100 });
			const { service } = setup(new Map([[trade.id, trade]]));

			const updated = await service.fundAsSeller(trade.id, 50);

			expect(updated.sellerFunded).toBe(true);
			expect(updated.buyerFunded).toBe(false);
			expect(updated.status).toBe('seller_funded');
		});

		it('settles the trade when the buyer already funded', async () => {
			const trade = buildOtcTrade({
				buyerFunded: true,
				status: 'buyer_funded',
				expiresAt: 100,
			});
			const { service } = setup(new Map([[trade.id, trade]]));

			const updated = await service.fundAsSeller(trade.id, 50);
			expect(updated.status).toBe('settled');
		});

		it('rejects unknown, disputed, expired and refunded trades', async () => {
			const { service } = setup(
				new Map<string, OtcTrade>([
					[
						'disputed',
						buildOtcTrade({ id: 'disputed', status: 'disputed' }),
					],
					['expired', buildOtcTrade({ id: 'expired', status: 'expired' })],
					[
						'refunded',
						buildOtcTrade({ id: 'refunded', status: 'refunded' }),
					],
				])
			);

			await expect(service.fundAsSeller('missing')).rejects.toThrow(
				'OTC trade "missing" not found.'
			);
			await expect(service.fundAsSeller('disputed', 50)).rejects.toThrow(
				'Cannot fund while trade is disputed.'
			);
			await expect(
				service.fundAsSeller('expired', 2_000_000_000)
			).rejects.toThrow('Cannot fund an expired or refunded trade.');
			await expect(service.fundAsSeller('refunded', 50)).rejects.toThrow(
				'Cannot fund an expired or refunded trade.'
			);
		});
	});

	describe('fundAsBuyer', () => {
		it('marks the buyer as funded and settles with the seller later', async () => {
			const trade = buildOtcTrade({ expiresAt: 100 });
			const { service } = setup(new Map([[trade.id, trade]]));

			const funded = await service.fundAsBuyer(trade.id, 50);
			expect(funded.buyerFunded).toBe(true);
			expect(funded.status).toBe('buyer_funded');

			const settled = await service.fundAsSeller(trade.id, 50);
			expect(settled.status).toBe('settled');
		});

		it('rejects unknown, disputed, expired and refunded trades', async () => {
			const { service } = setup(
				new Map<string, OtcTrade>([
					[
						'disputed',
						buildOtcTrade({ id: 'disputed', status: 'disputed' }),
					],
					['expired', buildOtcTrade({ id: 'expired', status: 'expired' })],
					[
						'refunded',
						buildOtcTrade({ id: 'refunded', status: 'refunded' }),
					],
				])
			);

			await expect(service.fundAsBuyer('missing')).rejects.toThrow(
				'OTC trade "missing" not found.'
			);
			await expect(service.fundAsBuyer('disputed', 50)).rejects.toThrow(
				'Cannot fund while trade is disputed.'
			);
			await expect(
				service.fundAsBuyer('expired', 2_000_000_000)
			).rejects.toThrow('Cannot fund an expired or refunded trade.');
			await expect(service.fundAsBuyer('refunded', 50)).rejects.toThrow(
				'Cannot fund an expired or refunded trade.'
			);
		});
	});

	describe('raiseDispute', () => {
		it('opens a dispute with a trimmed reason', async () => {
			const trade = buildOtcTrade({ expiresAt: 100 });
			const { service } = setup(new Map([[trade.id, trade]]));

			const disputed = await service.raiseDispute(
				trade.id,
				'  Key not sent  ',
				50
			);

			expect(disputed.status).toBe('disputed');
			expect(disputed.disputeReason).toBe('Key not sent');
		});

		it('rejects a blank or missing reason before reading the trade', async () => {
			const { service } = setup();

			await expect(service.raiseDispute('missing', '   ')).rejects.toThrow(
				'A dispute reason is required.'
			);
			await expect(service.raiseDispute('missing', '')).rejects.toThrow(
				'A dispute reason is required.'
			);
		});

		it('rejects unknown and completed trades', async () => {
			const { service } = setup(
				new Map<string, OtcTrade>([
					[
						'settled',
						buildOtcTrade({
							id: 'settled',
							status: 'settled',
							sellerFunded: true,
							buyerFunded: true,
						}),
					],
					[
						'refunded',
						buildOtcTrade({ id: 'refunded', status: 'refunded' }),
					],
				])
			);

			await expect(
				service.raiseDispute('missing', 'Reason')
			).rejects.toThrow('OTC trade "missing" not found.');
			await expect(
				service.raiseDispute('settled', 'Reason')
			).rejects.toThrow('Completed trades cannot be disputed.');
			await expect(
				service.raiseDispute('refunded', 'Reason')
			).rejects.toThrow('Completed trades cannot be disputed.');
		});
	});

	describe('resolveDispute', () => {
		const decision = {
			outcome: 'settle_to_counterparties' as const,
			summary: 'Counterparties settled',
			resolvedAt: 1_800_000_000,
			arbiterAddress: ARBITER,
		};

		it('resolves a dispute with the arbiter decision', async () => {
			const trade = buildOtcTrade({
				id: 't',
				status: 'disputed',
				expiresAt: 100,
			});
			const { service } = setup(new Map([[trade.id, trade]]));

			const resolved = await service.resolveDispute(trade.id, decision);

			expect(resolved.status).toBe('resolved');
			expect(resolved.arbiterDecision).toEqual(decision);
		});

		it('refunds the trade when the arbiter chooses refund_all', async () => {
			const trade = buildOtcTrade({
				id: 't',
				status: 'disputed',
				expiresAt: 100,
			});
			const { service } = setup(new Map([[trade.id, trade]]));

			const refunded = await service.resolveDispute(trade.id, {
				...decision,
				outcome: 'refund_all',
			});

			expect(refunded.status).toBe('refunded');
		});

		it('marks custom outcomes as resolved', async () => {
			const trade = buildOtcTrade({
				id: 't',
				status: 'disputed',
				expiresAt: 100,
			});
			const { service } = setup(new Map([[trade.id, trade]]));

			const resolved = await service.resolveDispute(trade.id, {
				...decision,
				outcome: 'custom',
			});

			expect(resolved.status).toBe('resolved');
		});

		it('rejects an unknown trade', async () => {
			const { service } = setup();
			await expect(
				service.resolveDispute('missing', decision)
			).rejects.toThrow('OTC trade "missing" not found.');
		});
	});

	describe('refundTrade', () => {
		it('refunds an expired trade at or after expiry', async () => {
			const trade = buildOtcTrade({ id: 't', expiresAt: 100 });
			const { service } = setup(new Map([[trade.id, trade]]));

			const refunded = await service.refundTrade(trade.id, 100);
			expect(refunded.status).toBe('refunded');
		});

		it('rejects an unknown trade', async () => {
			const { service } = setup();
			await expect(service.refundTrade('missing', 100)).rejects.toThrow(
				'OTC trade "missing" not found.'
			);
		});

		it('rejects a disputed trade', async () => {
			const trade = buildOtcTrade({
				id: 't',
				status: 'disputed',
				expiresAt: 100,
			});
			const { service } = setup(new Map([[trade.id, trade]]));

			await expect(service.refundTrade(trade.id, 200)).rejects.toThrow(
				'Disputed trades are locked from refund until resolved.'
			);
		});

		it('rejects settled and resolved trades', async () => {
			const { service } = setup(
				new Map<string, OtcTrade>([
					[
						'settled',
						buildOtcTrade({
							id: 'settled',
							status: 'settled',
							sellerFunded: true,
							buyerFunded: true,
							expiresAt: 100,
						}),
					],
					[
						'resolved',
						buildOtcTrade({
							id: 'resolved',
							status: 'resolved',
							expiresAt: 100,
						}),
					],
				])
			);

			await expect(service.refundTrade('settled', 200)).rejects.toThrow(
				'Settled trades cannot be refunded.'
			);
			await expect(service.refundTrade('resolved', 200)).rejects.toThrow(
				'Settled trades cannot be refunded.'
			);
		});

		it('rejects a refund before expiry', async () => {
			const trade = buildOtcTrade({ id: 't', expiresAt: 100 });
			const { service } = setup(new Map([[trade.id, trade]]));

			await expect(service.refundTrade(trade.id, 99)).rejects.toThrow(
				'Refund is only available after expiry for unsettled trades.'
			);
		});
	});

	describe('createOtcContractService', () => {
		it('uses the supplied store instead of the shared store', async () => {
			const store = new Map<string, OtcTrade>();
			const service = createOtcContractService(undefined, undefined, store);

			const trade = await service.openTrade(
				SELLER,
				buildCreateOtcTradeParams({ expiresAt: 2_000_000_000 })
			);

			expect(store.get(trade.id)).toEqual(trade);
			expect(service.provider).toBeUndefined();
			expect(service.signer).toBeUndefined();
		});
	});
});
