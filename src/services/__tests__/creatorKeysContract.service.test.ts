import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { CreatorKeysContractService } from '@/services/creatorKeysContract.service';
import { buildStellarExpertTxUrl } from '@/constants/stellar';
import type { PermitTransferRequest } from '@/types/permit';

vi.mock('@/utils/env.utils', () => ({
	env: {
		VITE_STELLAR_RPC_URL: 'https://soroban-testnet.stellar.org',
		VITE_CREATOR_KEYS_CONTRACT_ID:
			'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
		VITE_STELLAR_NETWORK: 'testnet',
	},
}));

const VALID_ADDRESS =
	'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

describe('CreatorKeysContractService (#1033)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches metadata successfully using key_id', async () => {
		const mockGetMetadata = vi.fn().mockResolvedValue({
			result: {
				name: 'OnChain Name',
				symbol: 'KEY',
				description: 'OnChain Bio',
				image: 'QmTest',
			},
		});
		const factory = vi
			.fn()
			.mockReturnValue({ get_metadata: mockGetMetadata });
		const service = new CreatorKeysContractService(factory);

		const result = await service.getMetadata(VALID_ADDRESS);
		expect(result).toEqual({
			name: 'OnChain Name',
			symbol: 'KEY',
			description: 'OnChain Bio',
			image: 'QmTest',
		});
		expect(mockGetMetadata).toHaveBeenCalled();
	});

	it('throws error when keyId is invalid address', async () => {
		const service = new CreatorKeysContractService();
		await expect(service.getMetadata('invalid-address')).rejects.toThrow();
	});

	it('reads earnings streams for the requested creator', async () => {
		const creatorAddress = Keypair.random().publicKey();
		const streams = [{ id: 'stream-1', funded_amount: 10 }];
		const getStreams = vi.fn().mockResolvedValue({ result: streams });
		const factory = vi.fn().mockReturnValue({ get_streams: getStreams });
		const service = new CreatorKeysContractService(factory);

		await expect(service.getEarningsStreams(creatorAddress)).resolves.toEqual(
			streams
		);
		expect(getStreams).toHaveBeenCalledWith({
			creator_id: expect.objectContaining({}),
		});
	});

	it('submits batch_transfer successfully', async () => {
		const mockBatchTransfer = vi.fn().mockResolvedValue({
			hash: 'tx-hash-123',
		});
		const factory = vi
			.fn()
			.mockReturnValue({ batch_transfer: mockBatchTransfer });
		const service = new CreatorKeysContractService(factory);
		const recipientAddress = Keypair.random().publicKey();

		const result = await service.batch_transfer({
			creatorId: VALID_ADDRESS,
			recipients: [{ address: recipientAddress, quantity: 2 }],
		});

		expect(result).toEqual({
			success: true,
			hash: 'tx-hash-123',
			explorerUrl: buildStellarExpertTxUrl('tx-hash-123'),
		});
		expect(mockBatchTransfer).toHaveBeenCalled();
	});

	it('throws error when batch_transfer has invalid creatorId', async () => {
		const service = new CreatorKeysContractService();
		const recipientAddress = Keypair.random().publicKey();
		await expect(
			service.batch_transfer({
				creatorId: 'invalid-id',
				recipients: [{ address: recipientAddress, quantity: 1 }],
			})
		).rejects.toThrow();
	});
});

describe('CreatorKeysContractService permit boundary (#1390)', () => {
	it('reports permits as unsupported without a real contract adapter', async () => {
		const service = new CreatorKeysContractService();

		expect(service.supportsPermit()).toBe(false);
		await expect(service.getPermitNonce('GOWNER')).rejects.toThrow(
			/Signed permits are not supported/i
		);
	});

	it('forwards permit and transfer as one adapter submission', async () => {
		const getPermitNonce = vi.fn().mockResolvedValue(2n);
		const submitPermitAndTransfer = vi.fn().mockResolvedValue({
			hash: 'permit-transfer-hash',
		});
		const service = new CreatorKeysContractService(vi.fn(), {
			getPermitNonce,
			submitPermitAndTransfer,
		});
		const request = {
			permit: {
				domain: 'accesslayer.creator-keys.permit',
				version: 1,
				contract: 'CCONTRACT',
				networkPassphraseHash: 'network-hash',
				owner: 'GOWNER',
				spender: 'CSPENDER',
				key: 'CKEY',
				amount: '1',
				deadline: '1800000000',
				nonce: '2',
				message: 'exact-message',
			},
			signature: 'signature',
			recipient: 'CVAULT',
		} satisfies PermitTransferRequest;

		expect(service.supportsPermit()).toBe(true);
		await expect(service.getPermitNonce('GOWNER')).resolves.toBe(2n);
		await expect(service.submitPermitAndTransfer(request)).resolves.toEqual({
			hash: 'permit-transfer-hash',
		});
		expect(submitPermitAndTransfer).toHaveBeenCalledOnce();
		expect(submitPermitAndTransfer).toHaveBeenCalledWith(request);
	});
});
