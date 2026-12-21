import { describe, expect, it, vi } from 'vitest';
import {
	buildTradeSigningPayload,
	formatNonceCountdown,
	isStaleNonceError,
	signTradePayload,
} from '@/utils/tradeSigning.utils';
import { ApiError } from '@/services/api.service';

describe('tradeSigning.utils', () => {
	it('formats countdown in MM:SS', () => {
		expect(formatNonceCountdown(300)).toBe('05:00');
		expect(formatNonceCountdown(65)).toBe('01:05');
		expect(formatNonceCountdown(0)).toBe('00:00');
		expect(formatNonceCountdown(-5)).toBe('00:00');
	});

	it('builds deterministic payload with nonce for buy, sell, and transfer', () => {
		const buy = buildTradeSigningPayload({
			action: 'buy',
			wallet: 'GWALLET',
			creatorId: 'creator-1',
			amount: 3,
			nonce: 'nonce-1',
			maxPriceStroops: 5_000_000,
			issuedAt: '2026-01-01T00:00:00.000Z',
		});
		expect(buy.payload.nonce).toBe('nonce-1');
		expect(buy.payload.action).toBe('buy');
		expect(JSON.parse(buy.message)).toMatchObject({
			action: 'buy',
			wallet: 'GWALLET',
			creatorId: 'creator-1',
			amount: 3,
			nonce: 'nonce-1',
			maxPriceStroops: 5_000_000,
		});

		const transfer = buildTradeSigningPayload({
			action: 'transfer',
			wallet: 'GWALLET',
			creatorId: 'creator-1',
			amount: 1,
			recipient: 'GRECIPIENT',
			nonce: 'nonce-2',
			issuedAt: '2026-01-01T00:00:00.000Z',
		});
		expect(transfer.payload.recipient).toBe('GRECIPIENT');
		expect(transfer.payload.nonce).toBe('nonce-2');
	});

	it('signs payload message using signer.signMessage when available', async () => {
		const signMessage = vi.fn().mockResolvedValue('sig-xyz');
		const signed = await signTradePayload({
			action: 'sell',
			wallet: 'GWALLET',
			creatorId: 'creator-1',
			amount: 2,
			nonce: 'nonce-99',
			minPriceStroops: 1_000_000,
			signer: {
				type: 'software',
				sign: vi.fn(),
				getPublicKey: vi.fn(),
				signMessage,
			},
		});

		expect(signMessage).toHaveBeenCalledTimes(1);
		expect(signMessage).toHaveBeenCalledWith(signed.message);
		expect(signed.signature).toBe('sig-xyz');
		expect(signed.nonce).toBe('nonce-99');
		expect(signed.payload.nonce).toBe('nonce-99');
	});

	it('detects stale nonce errors from API codes and messages', () => {
		expect(
			isStaleNonceError(
				new ApiError('Bad nonce', 400, {
					success: false,
					message: 'Bad nonce',
					code: 'STALE_NONCE',
				})
			)
		).toBe(true);
		expect(
			isStaleNonceError(
				new Error('Nonce already used by another transaction')
			)
		).toBe(true);
		expect(isStaleNonceError(new Error('Nonce expired'))).toBe(true);
		expect(isStaleNonceError(new Error('Insufficient balance'))).toBe(false);
	});
});
