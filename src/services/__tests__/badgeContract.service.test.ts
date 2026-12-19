import { beforeEach, describe, expect, it } from 'vitest';
import { BadgeContractService } from '../badgeContract.service';
import {
	buildAwardBadgeParams,
	TEST_STELLAR_ADDRESS,
	TEST_WALLET_ADDRESS,
} from '@/test/builders';

const DEMO_WALLET =
	'GDEMOWALLET0000000000000000000000000000000000000000000000001';

describe('BadgeContractService', () => {
	let service: BadgeContractService;

	beforeEach(() => {
		service = new BadgeContractService();
	});

	describe('authorized issuers', () => {
		it('recognises seeded, added and prefix-based issuers', () => {
			expect(service.isAuthorizedIssuer(null)).toBe(false);
			expect(service.isAuthorizedIssuer(undefined)).toBe(false);
			expect(service.isAuthorizedIssuer('')).toBe(false);
			expect(
				service.isAuthorizedIssuer(
					'GISSUER00000000000000000000000000000000000000000000000000001'
				)
			).toBe(true);
			expect(service.isAuthorizedIssuer('GARBITRARY1')).toBe(true);
			expect(service.isAuthorizedIssuer('GARBITRARY2')).toBe(false);

			service.addAuthorizedIssuer('GARBITRARY2');
			expect(service.isAuthorizedIssuer('GARBITRARY2')).toBe(true);
		});
	});

	describe('badges_of', () => {
		it('returns seeded non-revoked badges for the demo wallet', async () => {
			const badges = await service.badges_of(DEMO_WALLET);

			expect(badges).toHaveLength(2);
			expect(badges.map(badge => badge.id)).toEqual(['badge-1', 'badge-2']);
		});

		it('returns an empty list for an empty or unknown address', async () => {
			await expect(service.badges_of('')).resolves.toEqual([]);
			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[]
			);
		});

		it('hides revoked badges from the wallet', async () => {
			const awarded = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await service.revoke_badge(TEST_WALLET_ADDRESS, {
				badgeId: awarded.id,
				reason: 'No longer valid',
			});

			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[]
			);
		});
	});

	describe('award_badge', () => {
		it('awards a soulbound badge and stores it for the recipient', async () => {
			const params = buildAwardBadgeParams({
				recipient: `  ${TEST_STELLAR_ADDRESS}  `,
			});

			const badge = await service.award_badge(TEST_WALLET_ADDRESS, params);

			expect(badge).toMatchObject({
				id: expect.stringMatching(/^badge-/),
				badgeType: 'early_contributor',
				name: 'Early Contributor',
				description: 'Awarded for early participation.',
				recipient: TEST_STELLAR_ADDRESS,
				issuer: TEST_WALLET_ADDRESS,
				nonTransferable: true,
			});
			expect(Number.isNaN(Date.parse(badge.awardedAt))).toBe(false);
			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[badge]
			);
		});

		it('accepts demo-style addresses that start with G', async () => {
			const badge = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams({
					recipient: DEMO_WALLET,
					badgeType: 'demo_badge',
					name: 'Demo Badge',
				})
			);

			expect(badge.recipient).toBe(DEMO_WALLET);
			expect(badge.badgeType).toBe('demo_badge');
		});

		it('rejects a missing issuer', async () => {
			await expect(
				service.award_badge('', buildAwardBadgeParams())
			).rejects.toThrow('Issuer address required');
		});

		it('rejects an invalid recipient address', async () => {
			await expect(
				service.award_badge(
					TEST_WALLET_ADDRESS,
					buildAwardBadgeParams({ recipient: 'not-an-address' })
				)
			).rejects.toThrow(
				'Invalid recipient address. Must be a valid Stellar public key.'
			);
		});

		it('blocks duplicate awards of the same active badge type', async () => {
			await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await expect(
				service.award_badge(
					TEST_WALLET_ADDRESS,
					buildAwardBadgeParams({ name: 'Early Contributor' })
				)
			).rejects.toThrow(
				'Duplicate award: Recipient already holds the "Early Contributor" badge.'
			);
		});

		it('allows re-awarding a badge type after the earlier one was revoked', async () => {
			const first = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);
			await service.revoke_badge(TEST_WALLET_ADDRESS, {
				badgeId: first.id,
				reason: 'Revoked',
			});

			const second = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			expect(second.id).not.toBe(first.id);
			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[second]
			);
		});
	});

	describe('revoke_badge', () => {
		it('marks the badge revoked with a trimmed reason', async () => {
			const awarded = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await expect(
				service.revoke_badge(TEST_WALLET_ADDRESS, {
					badgeId: awarded.id,
					reason: '  Fraud detected  ',
				})
			).resolves.toBeUndefined();

			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[]
			);
		});

		it('rejects a missing issuer', async () => {
			await expect(
				service.revoke_badge('', { badgeId: 'badge-1', reason: 'Reason' })
			).rejects.toThrow('Unauthorized: Issuer address required');
		});

		it('rejects a missing or blank reason', async () => {
			await expect(
				service.revoke_badge(TEST_WALLET_ADDRESS, {
					badgeId: 'badge-1',
					reason: '',
				})
			).rejects.toThrow('Revocation reason is required');
			await expect(
				service.revoke_badge(TEST_WALLET_ADDRESS, {
					badgeId: 'badge-1',
					reason: '   ',
				})
			).rejects.toThrow('Revocation reason is required');
		});

		it('rejects an unknown badge id', async () => {
			await expect(
				service.revoke_badge(TEST_WALLET_ADDRESS, {
					badgeId: 'missing-badge',
					reason: 'Reason',
				})
			).rejects.toThrow('Badge not found');
		});

		it('rejects a caller that is not the issuing authority', async () => {
			const awarded = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await expect(
				service.revoke_badge(TEST_STELLAR_ADDRESS, {
					badgeId: awarded.id,
					reason: 'Reason',
				})
			).rejects.toThrow(
				'Unauthorized: Only the issuing authority can revoke this badge'
			);
		});
	});

	describe('renounce_badge', () => {
		it('removes the badge from its owner', async () => {
			const awarded = await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await expect(
				service.renounce_badge(TEST_STELLAR_ADDRESS, awarded.id)
			).resolves.toBeUndefined();

			await expect(service.badges_of(TEST_STELLAR_ADDRESS)).resolves.toEqual(
				[]
			);
		});

		it('rejects a missing owner address', async () => {
			await expect(service.renounce_badge('', 'badge-1')).rejects.toThrow(
				'Unauthorized: Wallet address required'
			);
		});

		it('rejects an owner with no badges', async () => {
			await expect(
				service.renounce_badge(TEST_STELLAR_ADDRESS, 'badge-1')
			).rejects.toThrow('No badges found for wallet');
		});

		it('rejects renouncing a badge owned by someone else', async () => {
			await service.award_badge(
				TEST_WALLET_ADDRESS,
				buildAwardBadgeParams()
			);

			await expect(
				service.renounce_badge(TEST_STELLAR_ADDRESS, 'badge-1')
			).rejects.toThrow(
				'Unauthorized: Only the badge owner can renounce this badge'
			);
		});
	});

	describe('reset', () => {
		it('restores the seeded demo state', async () => {
			await service.renounce_badge(DEMO_WALLET, 'badge-1');
			expect(await service.badges_of(DEMO_WALLET)).toHaveLength(1);

			service.reset();

			expect(await service.badges_of(DEMO_WALLET)).toHaveLength(2);
			expect(service.isAuthorizedIssuer('GARBITRARY2')).toBe(false);
		});
	});
});
