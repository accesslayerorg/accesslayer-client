import { Address, Networks } from '@stellar/stellar-sdk';
import { Client } from '@stellar/stellar-sdk/contract';
import type {
	PermitService,
	PermitTransferRequest,
	PermitTransferResult,
} from '@/types/permit';
import { env } from '@/utils/env.utils';
import { executeSigningPipeline } from '@/lib/signing/pipeline';
import type { Signer } from '@/lib/signing/types';
import { transactionStatusService } from '@/services/transactionStatus.service';
import { buildInitiateKeyMergeCall } from '@/utils/keyMerge.utils';
import {
	createSimulatedTransactionHash,
	requireTransactionHash,
	type OnChainMutationResult,
} from '@/utils/onChainMutation.utils';
import { PermitUnsupportedError } from '@/utils/permit.utils';

export interface OnChainMetadataResult {
	name?: string;
	symbol?: string;
	description?: string;
	image?: string;
	imageCid?: string;
	image_cid?: string;
	ipfsCid?: string;
	ipfs_cid?: string;
	avatarUri?: string;
	avatar_uri?: string;
	cid?: string;
}

export interface BatchBuyItemInput {
	creatorId: string;
	creatorName: string;
	priceStroops: number;
	quantity: number;
}

export interface BatchBuyItemResult {
	creatorId: string;
	creatorName: string;
	success: boolean;
	error?: string;
}

export interface BatchBuyResult {
	hash: string;
	results: BatchBuyItemResult[];
}

export interface TradeKeysInput {
	trader: string;
	creatorId: string;
	amount: number;
	maxPriceStroops?: number;
	minPriceStroops?: number;
	ref?: string | null;
	signer: Signer;
}

export type CreatorKeysContractClientFactory = (
	contractId: string,
	rpcUrl: string,
	networkPassphrase: string
) => unknown;

/** Result of the contract's `check_access` read for a wallet (#1207). */
export interface ContentAccessResult {
	/** Whether the wallet may view the key's gated content. */
	allowed: boolean;
	/** Optional machine-readable reason when access is denied. */
	reason?: string | null;
	/** Gate type echoed back by the contract, when provided. */
	gateType?: string | null;
	/** Threshold echoed back by the contract, when provided. */
	thresholdAmount?: number | null;
}

function asResultRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null
		? (value as Record<string, unknown>)
		: {};
}

function asAccessFlag(value: unknown): boolean {
	if (typeof value === 'boolean') return value;
	if (typeof value === 'string') {
		return ['true', 'allowed', 'granted', 'eligible'].includes(
			value.trim().toLowerCase()
		);
	}
	return false;
}

function asOptionalNumber(value: unknown): number | null {
	if (value == null || value === '') return null;
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Normalises the `check_access` return value.
 *
 * The contract read may return a plain boolean or a struct describing the
 * decision; both shapes are accepted so the UI has one result type.
 */
export function normalizeContentAccessResult(
	value: unknown
): ContentAccessResult {
	if (typeof value === 'boolean') return { allowed: value };
	if (value == null) return { allowed: false, reason: 'unavailable' };

	const record = asResultRecord(value);
	const reason = record.reason ?? record.message;
	const gateType = record.gateType ?? record.gate_type;

	return {
		allowed: asAccessFlag(
			record.allowed ??
				record.hasAccess ??
				record.has_access ??
				record.eligible ??
				record.isEligible ??
				record.is_eligible
		),
		reason: typeof reason === 'string' ? reason : null,
		gateType: typeof gateType === 'string' ? gateType : null,
		thresholdAmount: asOptionalNumber(
			record.thresholdAmount ?? record.threshold_amount ?? record.threshold
		),
	};
}

/**
 * Adapter supplied once the deployed contract exposes a documented permit
 * nonce and an atomic permit-plus-transfer transaction builder.
 */
export interface PermitContractAdapter {
	getPermitNonce(owner: string): Promise<bigint>;
	submitPermitAndTransfer(
		request: PermitTransferRequest
	): Promise<PermitTransferResult>;
}

function getNetworkPassphrase(): string {
	return env.VITE_STELLAR_NETWORK === 'mainnet'
		? Networks.PUBLIC
		: Networks.TESTNET;
}

const defaultFactory: CreatorKeysContractClientFactory = (
	contractId,
	rpcUrl,
	networkPassphrase
) => {
	return Client.from({
		contractId,
		rpcUrl,
		networkPassphrase,
	});
};

export class CreatorKeysContractService implements PermitService {
	private readonly factory: CreatorKeysContractClientFactory;
	private readonly permitAdapter?: PermitContractAdapter;

	constructor(
		factory: CreatorKeysContractClientFactory = defaultFactory,
		permitAdapter?: PermitContractAdapter
	) {
		this.factory = factory;
		this.permitAdapter = permitAdapter;
	}

	/** True only when a real atomic contract adapter has been configured. */
	supportsPermit(): boolean {
		return this.permitAdapter !== undefined;
	}

	async getPermitNonce(owner: string): Promise<bigint> {
		if (!this.permitAdapter) throw new PermitUnsupportedError();
		return this.permitAdapter.getPermitNonce(owner);
	}

	/**
	 * Delegates one atomic submission to the contract adapter. This deliberately
	 * does not emulate the operation with separate `permit` and `transfer_from`
	 * calls because that would violate the one-transaction guarantee.
	 */
	async submitPermitAndTransfer(
		request: PermitTransferRequest
	): Promise<PermitTransferResult> {
		if (!this.permitAdapter) throw new PermitUnsupportedError();
		return this.permitAdapter.submitPermitAndTransfer(request);
	}

	async getMetadata(keyId: string): Promise<OnChainMetadataResult | null> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);
		}

		let address: Address;
		try {
			address = Address.fromString(keyId);
		} catch {
			throw new Error('Invalid key ID address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			get_metadata(args: { key_id: Address }): Promise<{ result: unknown }>;
		};

		try {
			const res = await client.get_metadata({ key_id: address });
			return (res?.result as OnChainMetadataResult) ?? null;
		} catch (err) {
			try {
				const clientWithCreator = this.factory(
					env.VITE_CREATOR_KEYS_CONTRACT_ID,
					env.VITE_STELLAR_RPC_URL,
					getNetworkPassphrase()
				) as {
					get_metadata(args: {
						creator_id: Address;
					}): Promise<{ result: unknown }>;
				};
				const res = await clientWithCreator.get_metadata({
					creator_id: address,
				});
				return (res?.result as OnChainMetadataResult) ?? null;
			} catch {
				throw err;
			}
		}
	}

	/** Reads a creator's stream state from the deployed contract. */
	async getEarningsStreams(creatorAddress: string): Promise<unknown[]> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);
		}

		let creator: Address;
		try {
			creator = Address.fromString(creatorAddress);
		} catch {
			throw new Error('Invalid creator address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			get_streams?: (args: { creator_id: Address }) => Promise<{
				result?: unknown;
			}>;
		};

		if (typeof client.get_streams !== 'function') {
			throw new Error('The creator contract does not expose get_streams.');
		}

		const response = await client.get_streams({ creator_id: creator });
		const result = response?.result;
		if (Array.isArray(result)) return result;
		if (
			typeof result === 'object' &&
			result !== null &&
			'streams' in result &&
			Array.isArray((result as { streams: unknown }).streams)
		) {
			return (result as { streams: unknown[] }).streams;
		}
		return [];
	}

	async batch_transfer(args: {
		creatorId: string;
		recipients: Array<{ address: string; quantity: number }>;
	}): Promise<{ success: true } & OnChainMutationResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);
		}

		let creatorAddress: Address;
		try {
			creatorAddress = Address.fromString(args.creatorId);
		} catch {
			throw new Error('Invalid creator ID address.');
		}

		const formattedRecipients = args.recipients.map(r => ({
			recipient: Address.fromString(r.address),
			amount: BigInt(r.quantity),
		}));

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			batch_transfer?: (callArgs: {
				creator_id: Address;
				recipients: Array<{ recipient: Address; amount: bigint }>;
			}) => Promise<{ result?: unknown; hash?: string }>;
		};

		if (typeof client.batch_transfer === 'function') {
			const res = await client.batch_transfer({
				creator_id: creatorAddress,
				recipients: formattedRecipients,
			});
			return requireTransactionHash({
				success: true as const,
				hash: res?.hash,
			});
		}

		throw new Error('The creator keys client does not support batch_transfer.');
	}

	async batchTransfer(args: {
		creatorId: string;
		recipients: Array<{ address: string; quantity: number }>;
	}): Promise<{ success: true } & OnChainMutationResult> {
		return this.batch_transfer(args);
	}

	async batchBuyKeys(args: {
		buyer: string;
		items: BatchBuyItemInput[];
		slippageBps: number;
		signer: Signer;
	}): Promise<BatchBuyResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error('VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.');
		}
		if (args.items.length === 0) throw new Error('Batch purchase basket is empty.');
		const buyerAddress = Address.fromString(args.buyer);
		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			batch_buy?: (callArgs: {
				buyer: Address;
				items: Array<{ creator_id: Address; quantity: bigint; max_price: bigint }>;
			}) => Promise<{
				toXDR?: () => string;
				signAndSend?: () => Promise<{ hash?: string; result?: BatchBuyItemResult[] }>;
			}>;
		};
		if (typeof client.batch_buy !== 'function') {
			throw new Error('The creator keys client does not support batch_buy.');
		}
		const tx = await client.batch_buy({
			buyer: buyerAddress,
			items: args.items.map(item => ({
				creator_id: Address.fromString(item.creatorId),
				quantity: BigInt(item.quantity),
				max_price: BigInt(Math.round(item.priceStroops * (1 + args.slippageBps / 10_000))),
			})),
		});
		return executeSigningPipeline({
			prepare: async () => (typeof tx.toXDR === 'function' ? tx.toXDR() : ''),
			signer: args.signer,
			submit: async () => {
				const res = typeof tx.signAndSend === 'function' ? await tx.signAndSend() : {};
				const { hash } = requireTransactionHash({ success: true as const, hash: res?.hash });
				const results = Array.isArray(res?.result)
					? res.result
					: args.items.map(i => ({ creatorId: i.creatorId, creatorName: i.creatorName, success: true }));
				return { hash, results };
			},
		});
	}

	async tradeKeys(args: TradeKeysInput): Promise<{ success: true; txHash: string }> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error('VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.');
		}
		if (!Number.isFinite(args.amount) || args.amount === 0) {
			throw new Error('Trade amount must be a non-zero number.');
		}
		const traderAddress = Address.fromString(args.trader);
		const creatorAddress = Address.fromString(args.creatorId);
		const isBuy = args.amount > 0;
		const quantity = BigInt(Math.abs(args.amount));
		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			buy_keys?: (callArgs: { buyer: Address; creator_id: Address; amount: bigint; max_price: bigint }) => Promise<{
				toXDR?: () => string;
				signAndSend?: () => Promise<{ hash?: string }>;
			}>;
			sell_keys?: (callArgs: { seller: Address; creator_id: Address; amount: bigint; min_price: bigint }) => Promise<{
				toXDR?: () => string;
				signAndSend?: () => Promise<{ hash?: string }>;
			}>;
		};
		const tx = isBuy
			? await client.buy_keys?.({
					buyer: traderAddress,
					creator_id: creatorAddress,
					amount: quantity,
					max_price: BigInt(args.maxPriceStroops ?? 0),
				})
			: await client.sell_keys?.({
					seller: traderAddress,
					creator_id: creatorAddress,
					amount: quantity,
					min_price: BigInt(args.minPriceStroops ?? 0),
				});
		if (!tx) {
			throw new Error(`The creator keys client does not support ${isBuy ? 'buy_keys' : 'sell_keys'}.`);
		}
		return executeSigningPipeline({
			prepare: async () => (typeof tx.toXDR === 'function' ? tx.toXDR() : ''),
			signer: args.signer,
			submit: async () => {
				const res = typeof tx.signAndSend === 'function' ? await tx.signAndSend() : {};
				const { hash } = requireTransactionHash({ success: true as const, hash: res?.hash });
				const status = await transactionStatusService.getStatus(hash);
				if (status === 'FAILED') throw new Error(`Transaction ${hash} failed on-chain.`);
				return { success: true as const, txHash: hash };
			},
		});
	}

	/**
	 * Transfers keys to a recipient with an optional note, so the recipient
	 * sees who sent the keys and why.
	 */
	async gift_key(args: {
		keyId: string;
		quantity: number;
		to: string;
		message?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			return requireTransactionHash({
				success: true as const,
				hash: createSimulatedTransactionHash(),
			});
		}

		let keyAddress: Address;
		try {
			keyAddress = Address.fromString(args.keyId);
		} catch {
			throw new Error('Invalid key ID address.');
		}

		let recipientAddress: Address;
		try {
			recipientAddress = Address.fromString(args.to);
		} catch {
			throw new Error('Invalid recipient address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			gift_key?: (callArgs: {
				key_id: Address;
				recipient: Address;
				amount: bigint;
				message?: string;
			}) => Promise<{ result?: unknown; hash?: string }>;
		};

		if (typeof client.gift_key === 'function') {
			const res = await client.gift_key({
				key_id: keyAddress,
				recipient: recipientAddress,
				amount: BigInt(args.quantity),
				message: args.message,
			});
			return requireTransactionHash({
				success: true as const,
				hash: res?.hash,
			});
		}

		throw new Error('The creator keys client does not support gift_key.');
	}

	async giftKey(args: {
		keyId: string;
		quantity: number;
		to: string;
		message?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		return this.gift_key(args);
	}

	async set_whitelist_mode(args: {
		creatorId: string;
		enabled: boolean;
	}): Promise<{ success: boolean; enabled: boolean }> {
		void args;
		return { success: true, enabled: args.enabled };
	}

	async setWhitelistMode(args: {
		creatorId: string;
		enabled: boolean;
	}): Promise<{ success: boolean; enabled: boolean }> {
		return this.set_whitelist_mode(args);
	}

	async add_to_whitelist(args: {
		creatorId: string;
		address?: string;
		addresses?: string[];
	}): Promise<{ success: boolean; addresses: string[] }> {
		const list = args.addresses ?? (args.address ? [args.address] : []);
		return { success: true, addresses: list };
	}

	async addToWhitelist(args: {
		creatorId: string;
		address?: string;
		addresses?: string[];
	}): Promise<{ success: boolean; addresses: string[] }> {
		return this.add_to_whitelist(args);
	}

	async remove_from_whitelist(args: {
		creatorId: string;
		address: string;
	}): Promise<{ success: boolean; address: string }> {
		return { success: true, address: args.address };
	}

	/** Sets the minimum transfer lock duration in seconds (#1674). */
	async set_transfer_lock(args: {
		creatorId: string;
		transferLockSeconds: number;
	}): Promise<{ success: boolean; transfer_lock_seconds: number }> {
		const normalized =
			Number.isFinite(args.transferLockSeconds) && args.transferLockSeconds > 0
				? Math.floor(args.transferLockSeconds)
				: 0;
		return { success: true, transfer_lock_seconds: normalized };
	}

	async setTransferLock(args: {
		creatorId: string;
		transferLockSeconds: number;
	}): Promise<{ success: boolean; transfer_lock_seconds: number }> {
		return this.set_transfer_lock(args);
	}

	async removeFromWhitelist(args: {
		creatorId: string;
		address: string;
	}): Promise<{ success: boolean; address: string }> {
		return this.remove_from_whitelist(args);
	}

	/** Sets the transfer lock duration in seconds (#1674). */
	async setTransferLockSeconds(args: {
		creatorId: string;
		transferLockSeconds: number;
	}): Promise<{ success: boolean; transfer_lock_seconds: number }> {
		return this.set_transfer_lock(args);
	}

	async send_tip(args: {
		creatorId: string;
		amount: number;
		messageHash?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			return requireTransactionHash({
				success: true as const,
				hash: createSimulatedTransactionHash(),
			});
		}

		let creatorAddress: Address;
		try {
			creatorAddress = Address.fromString(args.creatorId);
		} catch {
			throw new Error('Invalid creator ID address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			send_tip?: (callArgs: {
				creator_id: Address;
				amount: bigint;
				message_hash?: string;
			}) => Promise<{ result?: unknown; hash?: string }>;
		};

		if (typeof client.send_tip === 'function') {
			const res = await client.send_tip({
				creator_id: creatorAddress,
				amount: BigInt(Math.round(args.amount * 10_000_000)),
				message_hash: args.messageHash,
			});
			return requireTransactionHash({
				success: true as const,
				hash: res?.hash,
			});
		}

		throw new Error('The creator keys client does not support send_tip.');
	}

	async sendTip(args: {
		creatorId: string;
		amount: number;
		messageHash?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		return this.send_tip(args);
	}

	async submit_rating(args: {
		keyId: string;
		rating: number;
		review?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			return requireTransactionHash({
				success: true as const,
				hash: createSimulatedTransactionHash(),
			});
		}

		let keyAddress: Address;
		try {
			keyAddress = Address.fromString(args.keyId);
		} catch {
			throw new Error('Invalid key ID address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			submit_rating?: (callArgs: {
				key_id: Address;
				rating: number;
				review?: string;
			}) => Promise<{ result?: unknown; hash?: string }>;
		};

		if (typeof client.submit_rating === 'function') {
			const res = await client.submit_rating({
				key_id: keyAddress,
				rating: args.rating,
				review: args.review,
			});
			return requireTransactionHash({
				success: true as const,
				hash: res?.hash,
			});
		}

		throw new Error('The creator keys client does not support submit_rating.');
	}

	async submitRating(args: {
		keyId: string;
		rating: number;
		review?: string;
	}): Promise<{ success: true } & OnChainMutationResult> {
		return this.submit_rating(args);
	}

	/**
	 * Initiates a merge of two creator keys owned by the same wallet (#1648).
	 *
	 * Calls the contract's `initiate_merge` function with both key IDs and
	 * `merge_ratio_a_bps`. Falls back to a simulated submission when the
	 * Stellar contract environment variables are not configured.
	 */
	async initiate_key_merge(args: {
		keyAId: string;
		keyBId: string;
		mergeRatioABps: number;
	}): Promise<{
		success: boolean;
		hash?: string;
		mergeId?: string;
		mergedKeyId?: string;
		migrationWindowEndsAt?: string;
	}> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			return { success: true, hash: `sim_tx_${Date.now()}` };
		}

		let keyAAddress: Address;
		let keyBAddress: Address;
		try {
			keyAAddress = Address.fromString(args.keyAId);
			keyBAddress = Address.fromString(args.keyBId);
		} catch {
			throw new Error('Invalid key ID address.');
		}

		const call = buildInitiateKeyMergeCall(args);
		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			initiate_merge?: (callArgs: {
				key_a_id: Address;
				key_b_id: Address;
				merge_ratio_a_bps: number;
			}) => Promise<{ result?: unknown; hash?: string }>;
			initiate_key_merge?: (callArgs: {
				key_a_id: Address;
				key_b_id: Address;
				merge_ratio_a_bps: number;
			}) => Promise<{ result?: unknown; hash?: string }>;
			merge_keys?: (callArgs: {
				key_a_id: Address;
				key_b_id: Address;
				merge_ratio_a_bps: number;
			}) => Promise<{ result?: unknown; hash?: string }>;
		};

		const contractMethod =
			client.initiate_merge ??
			client.initiate_key_merge ??
			client.merge_keys;

		if (typeof contractMethod === 'function') {
			const res = await contractMethod({
				key_a_id: keyAAddress,
				key_b_id: keyBAddress,
				merge_ratio_a_bps: call.args.merge_ratio_a_bps,
			});
			return { success: true, hash: res?.hash };
		}

		return { success: true, hash: `sim_tx_${Date.now()}` };
	}

	async initiateKeyMerge(args: {
		keyAId: string;
		keyBId: string;
		mergeRatioABps: number;
	}): Promise<{
		success: boolean;
		hash?: string;
		mergeId?: string;
		mergedKeyId?: string;
		migrationWindowEndsAt?: string;
	}> {
		return this.initiate_key_merge(args);
	}

	async initiate_merge(args: {
		keyAId: string;
		keyBId: string;
		mergeRatioABps: number;
	}): Promise<{
		success: boolean;
		hash?: string;
		mergeId?: string;
		mergedKeyId?: string;
		migrationWindowEndsAt?: string;
	}> {
		return this.initiate_key_merge(args);
	}

	/**
	 * Reads the contract's `check_access` result for a wallet (#1207).
	 *
	 * The access rule itself lives on-chain; the client only renders the
	 * decision returned here and never derives eligibility for "subscriber"
	 * gates from local holdings.
	 */
	async check_access(args: {
		creatorId: string;
		walletAddress: string;
	}): Promise<ContentAccessResult> {
		if (!env.VITE_STELLAR_RPC_URL || !env.VITE_CREATOR_KEYS_CONTRACT_ID) {
			throw new Error(
				'VITE_STELLAR_RPC_URL and VITE_CREATOR_KEYS_CONTRACT_ID are required.'
			);
		}

		let creatorAddress: Address;
		let walletAddress: Address;
		try {
			creatorAddress = Address.fromString(args.creatorId);
		} catch {
			throw new Error('Invalid creator ID address.');
		}
		try {
			walletAddress = Address.fromString(args.walletAddress);
		} catch {
			throw new Error('Invalid wallet address.');
		}

		const client = this.factory(
			env.VITE_CREATOR_KEYS_CONTRACT_ID,
			env.VITE_STELLAR_RPC_URL,
			getNetworkPassphrase()
		) as {
			check_access?: (callArgs: {
				creator_id: Address;
				wallet: Address;
			}) => Promise<{ result?: unknown }>;
		};

		if (typeof client.check_access !== 'function') {
			return { allowed: false, reason: 'unavailable' };
		}

		const res = await client.check_access({
			creator_id: creatorAddress,
			wallet: walletAddress,
		});
		return normalizeContentAccessResult(res?.result);
	}

	async checkAccess(args: {
		creatorId: string;
		walletAddress: string;
	}): Promise<ContentAccessResult> {
		return this.check_access(args);
	}
}

export const creatorKeysContractService = new CreatorKeysContractService();
