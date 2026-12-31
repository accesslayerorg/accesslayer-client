import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
	DEFAULT_NONCE_TTL_SECONDS,
	fetchWalletNonce,
	nonceService,
	normalizeNonceResponse,
} from '@/services/nonce.service';

describe('nonce.service', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches nonce from GET /nonce/:wallet and defaults to 5 min TTL', async () => {
		const getSpy = vi
			.spyOn(
				(
					nonceService as unknown as {
						api: { get: (...args: unknown[]) => Promise<unknown> };
					}
				).api,
				'get'
			)
			.mockResolvedValueOnce({
				data: {
					success: true,
					data: { nonce: 'nonce-abc-123' },
				},
			});

		const result = await fetchWalletNonce('GABC123456789');

		expect(getSpy).toHaveBeenCalledWith('/nonce/GABC123456789');
		expect(result.nonce).toBe('nonce-abc-123');
		expect(result.ttlSeconds).toBe(DEFAULT_NONCE_TTL_SECONDS);
		expect(result.wallet).toBe('GABC123456789');
		expect(result.expiresAt).toBeGreaterThan(Date.now());
	});

	it('normalizes explicit ttlSeconds and expiresAt fields', () => {
		const now = 1_700_000_000_000;
		const withTtl = normalizeNonceResponse(
			{ nonce: 'n-1', ttlSeconds: 120 },
			'GWALLET',
			now
		);
		expect(withTtl).toEqual({
			nonce: 'n-1',
			ttlSeconds: 120,
			expiresAt: now + 120_000,
			wallet: 'GWALLET',
		});

		const withExpiresAt = normalizeNonceResponse(
			{ data: { nonce: 42, expiresAt: now + 90_000 } },
			'GWALLET',
			now
		);
		expect(withExpiresAt).toEqual({
			nonce: '42',
			ttlSeconds: 90,
			expiresAt: now + 90_000,
			wallet: 'GWALLET',
		});
	});

	it('throws when nonce is missing from response', () => {
		expect(() => normalizeNonceResponse({ data: {} }, 'GWALLET')).toThrow(
			'Invalid nonce response from server.'
		);
	});
});
