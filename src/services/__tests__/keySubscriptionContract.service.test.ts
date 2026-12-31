import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Address, Networks } from '@stellar/stellar-sdk';
import { KeySubscriptionContractService } from '../keySubscriptionContract.service';
import {
	buildKeySubscription,
	TEST_CONTRACT_ADDRESS,
	TEST_STELLAR_ADDRESS,
} from '@/test/builders';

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

const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

const rawSubscription = {
	id: 'sub-1',
	creator_id: TEST_CONTRACT_ADDRESS,
	investor_address: TEST_STELLAR_ADDRESS,
	amount_xlm: 10,
	interval: 'monthly',
	interval_seconds: 2_592_000,
	next_execution_at: '2026-02-01T00:00:00.000Z',
	total_invested_xlm: 10,
	status: 'active',
	created_at: '2026-01-01T00:00:00.000Z',
	updated_at: '2026-01-01T00:00:00.000Z',
};

const expectedSubscription = buildKeySubscription({ id: 'sub-1' });

interface KeySubscriptionClient {
	create_subscription?: (args: {
		creator_id: Address;
		amount: bigint;
		interval_seconds: bigint;
	}) => Promise<{ result?: unknown; hash?: string }>;
	cancel_subscription?: (args: {
		subscription_id: Address;
	}) => Promise<{ result?: unknown; hash?: string }>;
	get_subscription?: (args: {
		subscription_id: Address;
	}) => Promise<{ result?: unknown }>;
	get_subscriptions_for_investor?: (args: {
		investor: Address;
	}) => Promise<{ result?: unknown }>;
	get_subscriptions_for_creator?: (args: {
		creator_id: Address;
	}) => Promise<{ result?: unknown }>;
}

function createClient(
	overrides: Partial<KeySubscriptionClient> = {}
): KeySubscriptionClient {
	return {
		create_subscription: vi.fn().mockResolvedValue({
			result: rawSubscription,
			hash: 'create-hash',
		}),
		cancel_subscription: vi.fn().mockResolvedValue({ hash: 'cancel-hash' }),
		get_subscription: vi.fn().mockResolvedValue({ result: rawSubscription }),
		get_subscriptions_for_investor: vi
			.fn()
			.mockResolvedValue({ result: [rawSubscription] }),
		get_subscriptions_for_creator: vi
			.fn()
			.mockResolvedValue({ result: [rawSubscription] }),
		...overrides,
	};
}

function setup(client = createClient()) {
	const factory = vi.fn().mockReturnValue(client);
	return {
		client,
		factory,
		service: new KeySubscriptionContractService(factory),
	};
}

describe('KeySubscriptionContractService', () => {
	beforeEach(() => {
		mocks.env.VITE_STELLAR_NETWORK = 'testnet';
		mocks.env.VITE_STELLAR_RPC_URL = 'https://rpc.example';
		mocks.env.VITE_CREATOR_KEYS_CONTRACT_ID = contractId;
		mocks.clientFrom.mockReset();
	});

	describe('createSubscription', () => {
		it.each([
			['daily', 86_400n],
			['weekly', 604_800n],
			['monthly', 2_592_000n],
		] as const)(
			'encodes %s interval as %s seconds',
			async (interval, expectedSeconds) => {
				const { client, service } = setup();

				await service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval,
				});

				const args = vi.mocked(client.create_subscription!).mock
					.calls[0][0];
				expect(args.creator_id).toBeInstanceOf(Address);
				expect(args.creator_id.toString()).toBe(TEST_CONTRACT_ADDRESS);
				expect(args.amount).toBe(100_000_000n);
				expect(args.interval_seconds).toBe(expectedSeconds);
			}
		);

		it('rounds the XLM amount to stroops', async () => {
			const { client, service } = setup();

			await service.createSubscription({
				creatorId: TEST_CONTRACT_ADDRESS,
				amountXlm: 1.23456789,
				interval: 'monthly',
			});

			const args = vi.mocked(client.create_subscription!).mock.calls[0][0];
			expect(args.amount).toBe(12_345_679n);
		});

		it('decodes snake_case results and returns the transaction hash', async () => {
			const { service } = setup();

			await expect(
				service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval: 'monthly',
				})
			).resolves.toEqual({
				subscription: expectedSubscription,
				hash: 'create-hash',
			});
		});

		it('returns a null subscription when the result is missing', async () => {
			const { service } = setup(
				createClient({
					create_subscription: vi
						.fn()
						.mockResolvedValue({ result: undefined, hash: 'h' }),
				})
			);

			await expect(
				service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval: 'monthly',
				})
			).resolves.toEqual({ subscription: null, hash: 'h' });
		});

		it('rejects an invalid creator address', async () => {
			const { client, service } = setup();

			await expect(
				service.createSubscription({
					creatorId: 'not-an-address',
					amountXlm: 10,
					interval: 'monthly',
				})
			).rejects.toThrow('Invalid creator ID address.');
			expect(client.create_subscription).not.toHaveBeenCalled();
		});

		it('rejects when the client lacks create_subscription', async () => {
			const { service } = setup(
				createClient({ create_subscription: undefined })
			);

			await expect(
				service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval: 'monthly',
				})
			).rejects.toThrow('create_subscription not available on contract');
		});

		it('propagates contract simulation failures', async () => {
			const simulationError = new Error(
				'HostError: Error(Contract, #4) creator not found'
			);
			const { service } = setup(
				createClient({
					create_subscription: vi.fn().mockRejectedValue(simulationError),
				})
			);

			await expect(
				service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval: 'monthly',
				})
			).rejects.toBe(simulationError);
		});

		it('propagates RPC timeouts', async () => {
			const timeout = new Error('Request timed out');
			const { service } = setup(
				createClient({
					create_subscription: vi.fn().mockRejectedValue(timeout),
				})
			);

			await expect(
				service.createSubscription({
					creatorId: TEST_CONTRACT_ADDRESS,
					amountXlm: 10,
					interval: 'monthly',
				})
			).rejects.toBe(timeout);
		});
	});

	describe('cancelSubscription', () => {
		it('calls cancel_subscription with the subscription address', async () => {
			const { client, factory, service } = setup();

			await expect(
				service.cancelSubscription({
					subscriptionId: TEST_CONTRACT_ADDRESS,
				})
			).resolves.toEqual({ success: true, hash: 'cancel-hash' });

			expect(factory).toHaveBeenCalledWith(
				contractId,
				'https://rpc.example',
				Networks.TESTNET
			);
			const args = vi.mocked(client.cancel_subscription!).mock.calls[0][0];
			expect(args.subscription_id).toBeInstanceOf(Address);
			expect(args.subscription_id.toString()).toBe(TEST_CONTRACT_ADDRESS);
		});

		it('rejects an invalid subscription id', async () => {
			const { client, service } = setup();

			await expect(
				service.cancelSubscription({ subscriptionId: 'invalid' })
			).rejects.toThrow('Invalid subscription ID address.');
			expect(client.cancel_subscription).not.toHaveBeenCalled();
		});

		it('rejects when the client lacks cancel_subscription', async () => {
			const { service } = setup(
				createClient({ cancel_subscription: undefined })
			);

			await expect(
				service.cancelSubscription({
					subscriptionId: TEST_CONTRACT_ADDRESS,
				})
			).rejects.toThrow('cancel_subscription not available on contract');
		});

		it('propagates contract errors', async () => {
			const failure = new Error('HostError: Error(Contract, #9)');
			const { service } = setup(
				createClient({
					cancel_subscription: vi.fn().mockRejectedValue(failure),
				})
			);

			await expect(
				service.cancelSubscription({
					subscriptionId: TEST_CONTRACT_ADDRESS,
				})
			).rejects.toBe(failure);
		});
	});

	describe('getSubscription', () => {
		it('decodes a snake_case subscription', async () => {
			const { client, service } = setup();

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).resolves.toEqual(expectedSubscription);
			const args = vi.mocked(client.get_subscription!).mock.calls[0][0];
			expect(args.subscription_id.toString()).toBe(TEST_CONTRACT_ADDRESS);
		});

		it('applies defaults when optional fields are missing', async () => {
			const { service } = setup(
				createClient({
					get_subscription: vi
						.fn()
						.mockResolvedValue({ result: { id: 5 } }),
				})
			);

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).resolves.toEqual({
				id: '5',
				creatorId: '',
				investorAddress: '',
				amountXlm: 0,
				interval: 'monthly',
				intervalSeconds: 0,
				nextExecutionAt: '',
				totalInvestedXlm: 0,
				status: 'active',
				createdAt: '',
				updatedAt: '',
			});
		});

		it('returns null for a missing subscription result', async () => {
			const { service } = setup(
				createClient({
					get_subscription: vi.fn().mockResolvedValue({ result: null }),
				})
			);

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).resolves.toBeNull();
		});

		it('rejects an invalid subscription id', async () => {
			const { client, service } = setup();

			await expect(service.getSubscription('invalid')).rejects.toThrow(
				'Invalid subscription ID address.'
			);
			expect(client.get_subscription).not.toHaveBeenCalled();
		});

		it('rejects when the client lacks get_subscription', async () => {
			const { service } = setup(
				createClient({ get_subscription: undefined })
			);

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).rejects.toThrow('get_subscription not available on contract');
		});

		it('propagates RPC failures', async () => {
			const failure = new Error('RPC unavailable');
			const { service } = setup(
				createClient({
					get_subscription: vi.fn().mockRejectedValue(failure),
				})
			);

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).rejects.toBe(failure);
		});
	});

	describe('getSubscriptionsForInvestor', () => {
		it('encodes the investor address and decodes the list', async () => {
			const { client, service } = setup();

			await expect(
				service.getSubscriptionsForInvestor(TEST_STELLAR_ADDRESS)
			).resolves.toEqual([expectedSubscription]);
			const args = vi.mocked(client.get_subscriptions_for_investor!).mock
				.calls[0][0];
			expect(args.investor).toBeInstanceOf(Address);
			expect(args.investor.toString()).toBe(TEST_STELLAR_ADDRESS);
		});

		it('drops non-object entries from the result list', async () => {
			const { service } = setup(
				createClient({
					get_subscriptions_for_investor: vi.fn().mockResolvedValue({
						result: [rawSubscription, null, 'invalid'],
					}),
				})
			);

			await expect(
				service.getSubscriptionsForInvestor(TEST_STELLAR_ADDRESS)
			).resolves.toEqual([expectedSubscription]);
		});

		it('returns an empty list when the result is not an array', async () => {
			const { service } = setup(
				createClient({
					get_subscriptions_for_investor: vi
						.fn()
						.mockResolvedValue({ result: null }),
				})
			);

			await expect(
				service.getSubscriptionsForInvestor(TEST_STELLAR_ADDRESS)
			).resolves.toEqual([]);
		});

		it('rejects an invalid investor address', async () => {
			const { client, service } = setup();

			await expect(
				service.getSubscriptionsForInvestor('invalid')
			).rejects.toThrow('Invalid investor address.');
			expect(client.get_subscriptions_for_investor).not.toHaveBeenCalled();
		});

		it('rejects when the client lacks the method', async () => {
			const { service } = setup(
				createClient({ get_subscriptions_for_investor: undefined })
			);

			await expect(
				service.getSubscriptionsForInvestor(TEST_STELLAR_ADDRESS)
			).rejects.toThrow(
				'get_subscriptions_for_investor not available on contract'
			);
		});

		it('propagates RPC failures', async () => {
			const failure = new Error('Request timed out');
			const { service } = setup(
				createClient({
					get_subscriptions_for_investor: vi
						.fn()
						.mockRejectedValue(failure),
				})
			);

			await expect(
				service.getSubscriptionsForInvestor(TEST_STELLAR_ADDRESS)
			).rejects.toBe(failure);
		});
	});

	describe('getSubscriptionsForCreator', () => {
		it('encodes the creator address and decodes the list', async () => {
			const { client, service } = setup();

			await expect(
				service.getSubscriptionsForCreator(TEST_CONTRACT_ADDRESS)
			).resolves.toEqual([expectedSubscription]);
			const args = vi.mocked(client.get_subscriptions_for_creator!).mock
				.calls[0][0];
			expect(args.creator_id).toBeInstanceOf(Address);
			expect(args.creator_id.toString()).toBe(TEST_CONTRACT_ADDRESS);
		});

		it('returns an empty list when the result is not an array', async () => {
			const { service } = setup(
				createClient({
					get_subscriptions_for_creator: vi
						.fn()
						.mockResolvedValue({ result: undefined }),
				})
			);

			await expect(
				service.getSubscriptionsForCreator(TEST_CONTRACT_ADDRESS)
			).resolves.toEqual([]);
		});

		it('rejects an invalid creator address', async () => {
			const { client, service } = setup();

			await expect(
				service.getSubscriptionsForCreator('invalid')
			).rejects.toThrow('Invalid creator ID address.');
			expect(client.get_subscriptions_for_creator).not.toHaveBeenCalled();
		});

		it('rejects when the client lacks the method', async () => {
			const { service } = setup(
				createClient({ get_subscriptions_for_creator: undefined })
			);

			await expect(
				service.getSubscriptionsForCreator(TEST_CONTRACT_ADDRESS)
			).rejects.toThrow(
				'get_subscriptions_for_creator not available on contract'
			);
		});
	});

	describe('configuration and default factory', () => {
		it('rejects when the RPC URL or contract id is missing', async () => {
			const { service } = setup();
			mocks.env.VITE_STELLAR_RPC_URL = undefined;

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).rejects.toThrow(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);

			mocks.env.VITE_STELLAR_RPC_URL = 'https://rpc.example';
			mocks.env.VITE_CREATOR_KEYS_CONTRACT_ID = undefined;

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).rejects.toThrow(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);
		});

		it('builds the default client with the configured network', async () => {
			const client = createClient();
			mocks.clientFrom.mockReturnValue(client);
			mocks.env.VITE_STELLAR_NETWORK = 'mainnet';
			const service = new KeySubscriptionContractService();

			await expect(
				service.getSubscription(TEST_CONTRACT_ADDRESS)
			).resolves.toEqual(expectedSubscription);
			expect(mocks.clientFrom).toHaveBeenCalledWith({
				contractId,
				rpcUrl: 'https://rpc.example',
				networkPassphrase: Networks.PUBLIC,
			});
		});
	});
});
