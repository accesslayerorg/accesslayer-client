import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyMergeService } from '@/services/keyMerge.service';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';

describe('KeyMergeService (#1648)', () => {
	beforeEach(() => {
		keyMergeService.reset();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		keyMergeService.reset();
	});

	it('submits initiate_merge through the creator keys contract with both key IDs and ratio', async () => {
		const contractSpy = vi
			.spyOn(creatorKeysContractService, 'initiateKeyMerge')
			.mockResolvedValue({ success: true, hash: 'tx-merge-1' });

		const result = await keyMergeService.initiateMerge({
			keyAId: 'key-a',
			keyBId: 'key-b',
			mergeRatioABps: 5000,
		});

		expect(contractSpy).toHaveBeenCalledTimes(1);
		expect(contractSpy).toHaveBeenCalledWith({
			keyAId: 'key-a',
			keyBId: 'key-b',
			mergeRatioABps: 5000,
		});
		expect(result.success).toBe(true);
		expect(result.txHash).toBe('tx-merge-1');
		expect(result.merge).toMatchObject({
			keyAId: 'key-a',
			keyBId: 'key-b',
			mergedKeyId: 'key-b',
			mergeRatioABps: 5000,
			status: 'migrating',
		});

		await expect(keyMergeService.getMergeForKey('key-a')).resolves.toMatchObject({
			keyAId: 'key-a',
			keyBId: 'key-b',
		});
		await expect(keyMergeService.getMergeForKey('key-b')).resolves.toMatchObject({
			keyAId: 'key-a',
			keyBId: 'key-b',
		});
	});

	it('records a signed merge as pending multi-sig', async () => {
		vi.spyOn(creatorKeysContractService, 'initiateKeyMerge').mockResolvedValue({
			success: true,
			hash: 'tx-merge-2',
		});

		const result = await keyMergeService.initiateMerge({
			keyAId: 'key-a',
			keyBId: 'key-b',
			mergeRatioABps: 7500,
			signature: 'sig-abc',
			signer: '0xadmin',
		});

		expect(result.merge.status).toBe('pending_multisig');
		expect(result.merge.signatures).toEqual([
			expect.objectContaining({ signer: '0xadmin', signature: 'sig-abc' }),
		]);
	});

	it('rejects merging a key with itself or with an invalid ratio', async () => {
		const contractSpy = vi.spyOn(
			creatorKeysContractService,
			'initiateKeyMerge'
		);

		await expect(
			keyMergeService.initiateMerge({
				keyAId: 'key-a',
				keyBId: 'key-a',
				mergeRatioABps: 10_000,
			})
		).rejects.toThrow(/different keys/i);
		await expect(
			keyMergeService.initiateMerge({
				keyAId: 'key-a',
				keyBId: 'key-b',
				mergeRatioABps: 0,
			})
		).rejects.toThrow(/at least/i);
		expect(contractSpy).not.toHaveBeenCalled();
	});
});
