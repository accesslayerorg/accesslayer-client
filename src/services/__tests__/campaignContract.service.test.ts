import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Address, Networks } from '@stellar/stellar-sdk';
import type { Signer } from '@/lib/signing/types';
import {
	CampaignContractError,
	CampaignContractService,
	type CampaignContractClient,
} from '../campaignContract.service';
import { TEST_STELLAR_ADDRESS } from '@/test/builders';

const mocks = vi.hoisted(() => ({
	env: {
		VITE_STELLAR_NETWORK: 'testnet',
		VITE_STELLAR_RPC_URL: 'https://rpc.example',
		VITE_CREATOR_KEYS_CONTRACT_ID:
			'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
	} as {
		VITE_STELLAR_NETWORK: string;
		VITE_STELLAR_RPC_URL?: string;
		VITE_CREATOR_KEYS_CONTRACT_ID?: string;
	},
	clientFrom: vi.fn(),
}));

vi.mock('@/utils/env.utils', () => ({ env: mocks.env }));
vi.mock('@stellar/stellar-sdk/contract', () => ({
	Client: { from: mocks.clientFrom },
}));

const walletAddress = TEST_STELLAR_ADDRESS;
const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

function createSigner(): Signer {
	return {
		type: 'software',
		getPublicKey: vi.fn().mockResolvedValue(walletAddress),
		sign: vi.fn().mockResolvedValue('signed-xdr'),
	};
}

function createClient(
	overrides: Partial<CampaignContractClient> = {}
): CampaignContractClient {
	return {
		claim_campaign_reward: vi.fn().mockResolvedValue({
			signAndSend: vi.fn().mockResolvedValue({
				sendTransactionResponse: { hash: 'tx-hash' },
			}),
		}),
		...overrides,
	};
}

describe('CampaignContractService', () => {
	beforeEach(() => {
		mocks.env.VITE_STELLAR_NETWORK = 'testnet';
		mocks.env.VITE_STELLAR_RPC_URL = 'https://rpc.example';
		mocks.env.VITE_CREATOR_KEYS_CONTRACT_ID = contractId;
		mocks.clientFrom.mockReset();
	});

	it('calls claim_campaign_reward with the campaign id and claimant address', async () => {
		const signAndSend = vi.fn().mockResolvedValue({
			sendTransactionResponse: { hash: 'tx-hash' },
		});
		const claim_campaign_reward = vi.fn().mockResolvedValue({ signAndSend });
		const client: CampaignContractClient = { claim_campaign_reward };
		const factory = vi.fn().mockResolvedValue(client);
		const service = new CampaignContractService(factory);
		const signer = createSigner();

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer,
			})
		).resolves.toEqual({ hash: 'tx-hash' });

		const args = claim_campaign_reward.mock.calls[0][0];
		expect(args.campaign_id).toBe('campaign-7');
		expect(args.claimant).toBeInstanceOf(Address);
		expect(args.claimant.toString()).toBe(walletAddress);
		expect(signAndSend).toHaveBeenCalledOnce();
		expect(factory).toHaveBeenCalledWith(walletAddress, signer);
	});

	it('returns a null hash when the send response has no hash', async () => {
		const client = createClient({
			claim_campaign_reward: vi.fn().mockResolvedValue({
				signAndSend: vi
					.fn()
					.mockResolvedValue({ sendTransactionResponse: {} }),
			}),
		});
		const service = new CampaignContractService(
			vi.fn().mockResolvedValue(client)
		);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).resolves.toEqual({ hash: null });
	});

	it('rejects an empty campaign id before touching the client', async () => {
		const factory = vi.fn();
		const service = new CampaignContractService(factory);

		await expect(
			service.claimCampaignReward({
				campaignId: '',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).rejects.toThrow(CampaignContractError);
		await expect(
			service.claimCampaignReward({
				campaignId: '',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).rejects.toThrow('A campaign ID is required to claim.');
		expect(factory).not.toHaveBeenCalled();
	});

	it('requires a signer for the fund-moving claim', async () => {
		const factory = vi.fn();
		const service = new CampaignContractService(factory);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer: null,
			})
		).rejects.toThrow(
			'A connected wallet signer is required to claim campaign rewards.'
		);
		expect(factory).not.toHaveBeenCalled();
	});

	it('rejects an invalid wallet address', async () => {
		const factory = vi.fn();
		const service = new CampaignContractService(factory);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: 'not-a-stellar-address',
				signer: createSigner(),
			})
		).rejects.toThrow(CampaignContractError);
		expect(factory).not.toHaveBeenCalled();
	});

	it('propagates contract simulation failures unchanged', async () => {
		const simulationError = new Error(
			'HostError: Error(Contract, #5) campaign has not ended'
		);
		const client = createClient({
			claim_campaign_reward: vi.fn().mockRejectedValue(simulationError),
		});
		const service = new CampaignContractService(
			vi.fn().mockResolvedValue(client)
		);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).rejects.toBe(simulationError);
	});

	it('propagates signing timeouts unchanged', async () => {
		const timeout = new Error('Transaction timed out');
		const client = createClient({
			claim_campaign_reward: vi.fn().mockResolvedValue({
				signAndSend: vi.fn().mockRejectedValue(timeout),
			}),
		});
		const service = new CampaignContractService(
			vi.fn().mockResolvedValue(client)
		);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).rejects.toBe(timeout);
	});

	it('propagates client factory failures', async () => {
		const failure = new Error('RPC unavailable');
		const service = new CampaignContractService(
			vi.fn().mockRejectedValue(failure)
		);

		await expect(
			service.claimCampaignReward({
				campaignId: 'campaign-7',
				wallet: walletAddress,
				signer: createSigner(),
			})
		).rejects.toBe(failure);
	});

	describe('default client factory', () => {
		it('rejects when the RPC URL is missing', async () => {
			mocks.env.VITE_STELLAR_RPC_URL = undefined;
			const service = new CampaignContractService();

			await expect(
				service.claimCampaignReward({
					campaignId: 'campaign-7',
					wallet: walletAddress,
					signer: createSigner(),
				})
			).rejects.toThrow(
				'VITE_STELLAR_RPC_URL is required for campaign contract calls.'
			);
			expect(mocks.clientFrom).not.toHaveBeenCalled();
		});

		it('rejects when the contract id is missing', async () => {
			mocks.env.VITE_CREATOR_KEYS_CONTRACT_ID = undefined;
			const service = new CampaignContractService();

			await expect(
				service.claimCampaignReward({
					campaignId: 'campaign-7',
					wallet: walletAddress,
					signer: createSigner(),
				})
			).rejects.toThrow(
				'VITE_CREATOR_KEYS_CONTRACT_ID is required for campaign contract calls.'
			);
			expect(mocks.clientFrom).not.toHaveBeenCalled();
		});

		it('builds the client with the configured network and signer wiring', async () => {
			const signer = createSigner();
			const client = createClient();
			mocks.clientFrom.mockReturnValue(client);
			const service = new CampaignContractService();

			await useDefaultFactory(service, signer);

			expect(mocks.clientFrom).toHaveBeenCalledWith(
				expect.objectContaining({
					contractId,
					rpcUrl: 'https://rpc.example',
					networkPassphrase: Networks.TESTNET,
					publicKey: walletAddress,
				})
			);
			const options = mocks.clientFrom.mock.calls[0][0];
			await expect(options.signTransaction('unsigned-xdr')).resolves.toEqual(
				{ signedTxXdr: 'signed-xdr' }
			);
			expect(signer.sign).toHaveBeenCalledWith('unsigned-xdr');
		});

		it('uses the public network passphrase on mainnet', async () => {
			mocks.env.VITE_STELLAR_NETWORK = 'mainnet';
			mocks.clientFrom.mockReturnValue(createClient());
			const service = new CampaignContractService();

			await useDefaultFactory(service, createSigner());

			expect(mocks.clientFrom.mock.calls[0][0].networkPassphrase).toBe(
				Networks.PUBLIC
			);
		});
	});
});

async function useDefaultFactory(
	service: CampaignContractService,
	signer: Signer
): Promise<void> {
	await service.claimCampaignReward({
		campaignId: 'campaign-7',
		wallet: walletAddress,
		signer,
	});
}
