/**
 * Key merge types (#1648).
 *
 * A merge combines two creator keys owned by the same wallet into one merged
 * key. `mergeRatioABps` sets the conversion ratio for key A in basis points
 * (10,000 bps = 1 merged key per key A); key B converts 1:1. Holders migrate
 * their balances during the merge migration window.
 */

export type KeyMergeStatus =
	| 'pending_multisig'
	| 'pending'
	| 'migrating'
	| 'completed'
	| 'cancelled'
	| 'failed';

export interface KeyMergeSignature {
	signer: string;
	signature: string;
	signedAt?: string;
}

export interface KeyMerge {
	id: string;
	/** First source key (the key whose dashboard started the merge). */
	keyAId: string;
	/** Second source key selected by the creator. */
	keyBId: string;
	/** Key both source keys merge into. */
	mergedKeyId: string;
	mergedKeyName?: string;
	/** Conversion ratio for key A in basis points (10_000 = 1:1). */
	mergeRatioABps: number;
	/** Optional supply snapshot used for the merged supply preview. */
	supplyA?: number;
	supplyB?: number;
	mergedSupply?: number;
	status: KeyMergeStatus;
	createdAt?: string;
	/** ISO deadline for holder balance migration. */
	migrationWindowEndsAt: string;
	holdersTotalA: number;
	holdersMigratedA: number;
	holdersTotalB: number;
	holdersMigratedB: number;
	requiredSignatures?: number;
	totalSigners?: number;
	signatures?: KeyMergeSignature[];
	transactionHash?: string | null;
}

export interface KeyMergeConfig {
	/** Whether admin config requires multi-sig confirmation for merges. */
	requiresMultiSig: boolean;
	requiredSignatures: number;
	totalSigners: number;
	/** Default migration window length when no explicit deadline is set. */
	migrationWindowHours: number;
}

export interface InitiateKeyMergeInput {
	keyAId: string;
	keyBId: string;
	/** Conversion ratio for key A in basis points (10_000 = 1:1). */
	mergeRatioABps: number;
	/** Present when the merge confirmation was signed for multi-sig. */
	signature?: string;
	signer?: string;
}

export interface KeyMergeMultiSigInfo {
	requiredSignatures: number;
	totalSigners: number;
	signatures?: KeyMergeSignature[];
}

export interface InitiateKeyMergeResult {
	success: boolean;
	txHash?: string;
	merge: KeyMerge;
	multiSig?: KeyMergeMultiSigInfo | null;
}
