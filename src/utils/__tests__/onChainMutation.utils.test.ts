import { describe, expect, it } from 'vitest';
import { buildStellarExpertTxUrl } from '@/constants/stellar';
import { requireTransactionHash } from '@/utils/onChainMutation.utils';

describe('requireTransactionHash', () => {
	it('returns the hash and explorer URL for an on-chain result', () => {
		const result = requireTransactionHash({
			success: true,
			txHash: 'abc123',
		});

		expect(result.hash).toBe('abc123');
		expect(result.explorerUrl).toBe(buildStellarExpertTxUrl('abc123'));
	});

	it.each([null, undefined, ''])(
		'rejects a missing transaction hash (%s)',
		(hash: string | null | undefined) => {
			expect(() =>
				requireTransactionHash({ hash })
			).toThrow('On-chain mutation resolved without a transaction hash');
		}
	);
});
