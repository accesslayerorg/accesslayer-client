// src/services/keyMerge.service.ts
import { ApiError, BaseApiService, type APIResponse } from './api.service';
import { creatorKeysContractService } from './creatorKeysContract.service';
import {
	DEFAULT_MERGE_RATIO_BPS,
	DEFAULT_MIGRATION_WINDOW_HOURS,
	parseMergeRatioBps,
	validateMergeRatioBps,
} from '@/utils/keyMerge.utils';
import type {
	InitiateKeyMergeInput,
	InitiateKeyMergeResult,
	KeyMerge,
	KeyMergeConfig,
	KeyMergeSignature,
	KeyMergeStatus,
} from '@/types/keyMerge';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function asString(value: unknown): string | undefined {
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asNumber(value: unknown): number | undefined {
	if (value == null || value === '') return undefined;
	if (typeof value === 'bigint') return Number(value);
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
	if (typeof value === 'boolean') return value;
	if (value === 'true') return true;
	if (value === 'false') return false;
	return undefined;
}

function asTimestampString(value: unknown): string | undefined {
	if (typeof value === 'string' && value.trim()) return value.trim();
	const numeric = asNumber(value);
	if (numeric == null) return undefined;
	const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
	return new Date(ms).toISOString();
}

function normalizeStatus(value: unknown): KeyMergeStatus {
	const raw = (asString(value) ?? '').toLowerCase();
	if (
		raw === 'pending_multisig' ||
		raw === 'pending_multi_sig' ||
		raw === 'pending-multisig' ||
		raw === 'awaiting_signatures'
	) {
		return 'pending_multisig';
	}
	if (raw === 'migrating' || raw === 'active' || raw === 'in_progress') {
		return 'migrating';
	}
	if (raw === 'completed' || raw === 'executed' || raw === 'done') {
		return 'completed';
	}
	if (raw === 'cancelled' || raw === 'canceled') {
		return 'cancelled';
	}
	if (raw === 'failed' || raw === 'rejected') {
		return 'failed';
	}
	return 'pending';
}

function normalizeSignatures(value: unknown): KeyMergeSignature[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const signatures = value.reduce<KeyMergeSignature[]>((result, item) => {
		const record = asRecord(item);
		const signer =
			asString(record.signer) ?? asString(record.address) ?? '';
		const signature = asString(record.signature);
		if (!signer || !signature) return result;
		result.push({
			signer,
			signature,
			signedAt: asString(record.signedAt) ?? asString(record.signed_at),
		});
		return result;
	}, []);
	return signatures;
}

export const DEFAULT_KEY_MERGE_CONFIG: KeyMergeConfig = {
	requiresMultiSig: false,
	requiredSignatures: 0,
	totalSigners: 0,
	migrationWindowHours: DEFAULT_MIGRATION_WINDOW_HOURS,
};

export function normalizeKeyMergeConfig(raw: unknown): KeyMergeConfig {
	const envelope = asRecord(raw);
	const value = asRecord(envelope.data ?? envelope);
	const requiresMultiSig =
		asBoolean(
			value.requiresMultiSig ??
				value.requires_multisig ??
				value.multiSigRequired ??
				value.multi_sig_required ??
				value.requiresMultisig
		) ?? false;
	const requiredSignatures =
		asNumber(value.requiredSignatures ?? value.required_signatures) ??
		(requiresMultiSig ? 2 : 0);
	const totalSigners =
		asNumber(value.totalSigners ?? value.total_signers) ??
		(requiresMultiSig ? 3 : 0);
	const migrationWindowHours =
		asNumber(value.migrationWindowHours ?? value.migration_window_hours) ??
		DEFAULT_MIGRATION_WINDOW_HOURS;

	return {
		requiresMultiSig,
		requiredSignatures: Math.max(0, Math.floor(requiredSignatures)),
		totalSigners: Math.max(0, Math.floor(totalSigners)),
		migrationWindowHours: Math.max(1, migrationWindowHours),
	};
}

export function normalizeKeyMerge(raw: unknown): KeyMerge | null {
	const envelope = asRecord(raw);
	const value = asRecord(envelope.data ?? envelope);
	if (Object.keys(value).length === 0) return null;

	const keyAId =
		asString(value.keyAId) ??
		asString(value.key_a_id) ??
		asString(value.keyA) ??
		asString(value.sourceKeyAId) ??
		asString(value.source_key_a_id);
	const keyBId =
		asString(value.keyBId) ??
		asString(value.key_b_id) ??
		asString(value.keyB) ??
		asString(value.sourceKeyBId) ??
		asString(value.source_key_b_id);

	if (!keyAId || !keyBId) return null;

	const mergedKeyId =
		asString(value.mergedKeyId) ??
		asString(value.merged_key_id) ??
		asString(value.targetKeyId) ??
		asString(value.target_key_id) ??
		keyBId;
	const mergeRatioABps =
		asNumber(
			value.mergeRatioABps ??
				value.merge_ratio_a_bps ??
				value.mergeRatioBps ??
				value.merge_ratio_bps
		) ?? DEFAULT_MERGE_RATIO_BPS;
	const createdAt =
		asTimestampString(value.createdAt ?? value.created_at) ??
		new Date().toISOString();
	const migrationWindowEndsAt =
		asTimestampString(
			value.migrationWindowEndsAt ??
				value.migration_window_ends_at ??
				value.migrationEndsAt ??
				value.migration_ends_at ??
				value.migrationDeadline ??
				value.migration_deadline
		) ??
		new Date(
			Date.now() + DEFAULT_MIGRATION_WINDOW_HOURS * 3_600_000
		).toISOString();

	return {
		id:
			asString(value.id) ??
			asString(value.mergeId) ??
			asString(value.merge_id) ??
			`merge-${keyAId}-${keyBId}`,
		keyAId,
		keyBId,
		mergedKeyId,
		mergedKeyName:
			asString(value.mergedKeyName) ?? asString(value.merged_key_name),
		mergeRatioABps,
		supplyA: asNumber(value.supplyA ?? value.supply_a),
		supplyB: asNumber(value.supplyB ?? value.supply_b),
		mergedSupply: asNumber(value.mergedSupply ?? value.merged_supply),
		status: normalizeStatus(value.status),
		createdAt,
		migrationWindowEndsAt,
		holdersTotalA:
			asNumber(value.holdersTotalA ?? value.holders_total_a) ?? 0,
		holdersMigratedA:
			asNumber(value.holdersMigratedA ?? value.holders_migrated_a) ?? 0,
		holdersTotalB:
			asNumber(value.holdersTotalB ?? value.holders_total_b) ?? 0,
		holdersMigratedB:
			asNumber(value.holdersMigratedB ?? value.holders_migrated_b) ?? 0,
		requiredSignatures: asNumber(
			value.requiredSignatures ?? value.required_signatures
		),
		totalSigners: asNumber(value.totalSigners ?? value.total_signers),
		signatures: normalizeSignatures(value.signatures),
		transactionHash:
			asString(value.transactionHash) ?? asString(value.transaction_hash) ?? null,
	};
}

class KeyMergeService extends BaseApiService {
	/** Local records so the tracker/badge work right after submission. */
	private readonly localMerges = new Map<string, KeyMerge>();

	/** Read the admin merge config (multi-sig requirement + window length). */
	async getConfig(): Promise<KeyMergeConfig> {
		try {
			const response = await this.api.get<APIResponse<unknown>>(
				'/keys/merges/config'
			);
			return normalizeKeyMergeConfig(response.data.data ?? response.data);
		} catch (error) {
			throw this.handleError(error);
		}
	}

	/** Keeps a locally submitted merge available for the tracker and badges. */
	rememberMerge(merge: KeyMerge): void {
		this.localMerges.set(merge.id, merge);
	}

	private findLocalMerge(keyId: string): KeyMerge | null {
		for (const merge of this.localMerges.values()) {
			if (
				merge.id === keyId ||
				merge.keyAId === keyId ||
				merge.keyBId === keyId ||
				merge.mergedKeyId === keyId
			) {
				return merge;
			}
		}
		return null;
	}

	/** Clears local merge records (used by tests). */
	reset(): void {
		this.localMerges.clear();
	}

	/**
	 * Active merge record for a key (source A, source B or merged key).
	 * GET /keys/:keyId/merge
	 */
	async getMergeForKey(keyId: string): Promise<KeyMerge | null> {
		const local = this.findLocalMerge(keyId);
		if (local) return local;

		try {
			const response = await this.api.get<APIResponse<unknown>>(
				`/keys/${encodeURIComponent(keyId)}/merge`
			);
			return normalizeKeyMerge(response.data.data ?? response.data);
		} catch (error) {
			if (error instanceof ApiError && error.status === 404) return null;
			throw this.handleError(error);
		}
	}

	/**
	 * Initiates a merge. Calls the creator keys contract with both key IDs
	 * and `merge_ratio_a_bps`, then records the merge locally so the
	 * migration tracker and profile badges update immediately.
	 */
	async initiateMerge(
		input: InitiateKeyMergeInput
	): Promise<InitiateKeyMergeResult> {
		const keyAId = input.keyAId.trim();
		const keyBId = input.keyBId.trim();
		const mergeRatioABps =
			parseMergeRatioBps(input.mergeRatioABps) ?? input.mergeRatioABps;

		if (!keyAId || !keyBId) {
			throw new Error('Both source keys are required to initiate a merge.');
		}
		if (keyAId === keyBId) {
			throw new Error('Choose two different keys to merge.');
		}
		const ratioError = validateMergeRatioBps(mergeRatioABps);
		if (ratioError) {
			throw new Error(ratioError);
		}

		const contractResult =
			await creatorKeysContractService.initiateKeyMerge({
				keyAId,
				keyBId,
				mergeRatioABps,
			});

		const now = Date.now();
		const migrationWindowEndsAt =
			contractResult.migrationWindowEndsAt ??
			new Date(
				now + DEFAULT_MIGRATION_WINDOW_HOURS * 3_600_000
			).toISOString();
		const signatures = input.signature
			? [
					{
						signer: input.signer ?? '',
						signature: input.signature,
						signedAt: new Date(now).toISOString(),
					},
				]
			: undefined;

		const record: KeyMerge = {
			id: contractResult.mergeId ?? `merge-${contractResult.hash ?? now}`,
			keyAId,
			keyBId,
			mergedKeyId: contractResult.mergedKeyId ?? keyBId,
			mergeRatioABps,
			status: input.signature ? 'pending_multisig' : 'migrating',
			createdAt: new Date(now).toISOString(),
			migrationWindowEndsAt,
			holdersTotalA: 0,
			holdersMigratedA: 0,
			holdersTotalB: 0,
			holdersMigratedB: 0,
			signatures,
			transactionHash: contractResult.hash ?? null,
		};

		this.rememberMerge(record);

		return {
			success: contractResult.success,
			txHash: contractResult.hash,
			merge: record,
			multiSig: input.signature ? { requiredSignatures: 2, totalSigners: 3 } : null,
		};
	}
}

export const keyMergeService = new KeyMergeService();
