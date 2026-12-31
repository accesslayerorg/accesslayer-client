import { isOwnWallet } from '@/utils/isOwnWallet';
import { formatNumber } from '@/utils/numberFormat.utils';
import type { KeyMerge, KeyMergeStatus } from '@/types/keyMerge';

/** 10,000 basis points = 1 merged key per source key A. */
export const BPS_DENOMINATOR = 10_000;
export const DEFAULT_MERGE_RATIO_BPS = 10_000;
export const MIN_MERGE_RATIO_BPS = 1;
export const MAX_MERGE_RATIO_BPS = 100_000; // 10 merged keys per key A
export const DEFAULT_MIGRATION_WINDOW_HOURS = 72;

export interface MergeSupplyInput {
	supplyA: number;
	supplyB: number;
	mergeRatioABps: number;
}

export interface MergeRatioBreakdown {
	/** Merged keys minted per key A (bps / 10,000). */
	ratioA: number;
	/** Merged keys minted per key B (always 1:1). */
	ratioB: number;
	/** Merged supply contributed by key A holders. */
	contributionA: number;
	/** Merged supply contributed by key B holders. */
	contributionB: number;
	mergedSupply: number;
	/** Percentage of merged supply coming from key A (0-100). */
	shareA: number;
	/** Percentage of merged supply coming from key B (0-100). */
	shareB: number;
}

function roundSupply(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.round(value * 1_000_000) / 1_000_000;
}

function toFiniteNonNegative(value: number | null | undefined): number {
	return typeof value === 'number' && Number.isFinite(value) && value > 0
		? value
		: 0;
}

/** Parses the ratio input, returning null when it is not a valid integer bps. */
export function parseMergeRatioBps(input: string | number): number | null {
	if (typeof input === 'string') {
		const trimmed = input.trim();
		if (!trimmed) return null;
		const parsed = Number(trimmed);
		if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) return null;
		return parsed;
	}
	if (!Number.isFinite(input) || !Number.isInteger(input)) return null;
	return input;
}

/** Returns an error message when the ratio is invalid, otherwise null. */
export function validateMergeRatioBps(bps: number): string | null {
	if (!Number.isFinite(bps) || !Number.isInteger(bps)) {
		return 'Merge ratio must be a whole number of basis points.';
	}
	if (bps < MIN_MERGE_RATIO_BPS) {
		return `Merge ratio must be at least ${MIN_MERGE_RATIO_BPS} bps.`;
	}
	if (bps > MAX_MERGE_RATIO_BPS) {
		return `Merge ratio cannot exceed ${MAX_MERGE_RATIO_BPS.toLocaleString()} bps.`;
	}
	return null;
}

/** Conversion factor for key A (e.g. 5000 bps -> 0.5). */
export function getMergeRatioA(mergeRatioABps: number): number {
	if (!Number.isFinite(mergeRatioABps) || mergeRatioABps <= 0) return 0;
	return mergeRatioABps / BPS_DENOMINATOR;
}

/**
 * Estimated merged supply:
 * `supplyA * (mergeRatioABps / 10_000) + supplyB`.
 */
export function computeMergedSupply({
	supplyA,
	supplyB,
	mergeRatioABps,
}: MergeSupplyInput): number {
	return roundSupply(
		toFiniteNonNegative(supplyA) * getMergeRatioA(mergeRatioABps) +
			toFiniteNonNegative(supplyB)
	);
}

/** Full ratio breakdown shown in the preview card before confirmation. */
export function getMergeRatioBreakdown({
	supplyA,
	supplyB,
	mergeRatioABps,
}: MergeSupplyInput): MergeRatioBreakdown {
	const ratioA = getMergeRatioA(mergeRatioABps);
	const contributionA = roundSupply(toFiniteNonNegative(supplyA) * ratioA);
	const contributionB = roundSupply(toFiniteNonNegative(supplyB));
	const mergedSupply = roundSupply(contributionA + contributionB);
	const shareA =
		mergedSupply > 0 ? (contributionA / mergedSupply) * 100 : 0;
	const shareB = mergedSupply > 0 ? (contributionB / mergedSupply) * 100 : 0;

	return {
		ratioA,
		ratioB: 1,
		contributionA,
		contributionB,
		mergedSupply,
		shareA,
		shareB,
	};
}

/** Human-readable ratio such as `0.5 : 1`. */
export function formatMergeRatio(mergeRatioABps: number): string {
	const ratioA = getMergeRatioA(mergeRatioABps);
	return `${formatNumber(ratioA, { maximumFractionDigits: 4 })} : 1`;
}

export function parseMergeTimestampMs(
	timestamp: string | number | null | undefined
): number {
	if (timestamp == null || timestamp === '') return NaN;
	if (typeof timestamp === 'number') {
		return timestamp < 1_000_000_000_000 ? timestamp * 1000 : timestamp;
	}
	const parsed = Date.parse(timestamp);
	if (!Number.isNaN(parsed)) return parsed;
	const numeric = Number(timestamp);
	if (!Number.isNaN(numeric)) {
		return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
	}
	return NaN;
}

/** Milliseconds left in the migration window (never negative). */
export function getMigrationRemainingMs(
	migrationWindowEndsAt: string | number | null | undefined,
	now: number = Date.now()
): number {
	const deadline = parseMergeTimestampMs(migrationWindowEndsAt);
	if (Number.isNaN(deadline)) return 0;
	return Math.max(0, deadline - now);
}

export interface MigrationProgressInput {
	holdersMigratedA?: number | null;
	holdersTotalA?: number | null;
	holdersMigratedB?: number | null;
	holdersTotalB?: number | null;
}

export function getTotalMergeHolders(progress: MigrationProgressInput): number {
	return (
		toFiniteNonNegative(progress.holdersTotalA ?? 0) +
		toFiniteNonNegative(progress.holdersTotalB ?? 0)
	);
}

export function getTotalMigratedHolders(
	progress: MigrationProgressInput
): number {
	return Math.min(
		getTotalMergeHolders(progress),
		toFiniteNonNegative(progress.holdersMigratedA ?? 0) +
			toFiniteNonNegative(progress.holdersMigratedB ?? 0)
	);
}

function getPercent(migrated: number, total: number): number {
	if (total <= 0) return 0;
	return Math.min(100, Math.max(0, (migrated / total) * 100));
}

/** Migrated holder percentage (0-100) for a single source key. */
export function getKeyMigrationPercent(
	migrated: number | null | undefined,
	total: number | null | undefined
): number {
	return getPercent(
		toFiniteNonNegative(migrated ?? 0),
		toFiniteNonNegative(total ?? 0)
	);
}

/** Overall percentage of holders migrated across both source keys (0-100). */
export function getMigrationProgressPercent(
	progress: MigrationProgressInput
): number {
	return getPercent(
		getTotalMigratedHolders(progress),
		getTotalMergeHolders(progress)
	);
}

/** Whether the migration window is still open at `now`. */
export function isMigrationWindowOpen(
	merge: Pick<KeyMerge, 'migrationWindowEndsAt' | 'status'>,
	now: number = Date.now()
): boolean {
	if (merge.status === 'completed' || merge.status === 'cancelled') {
		return false;
	}
	return getMigrationRemainingMs(merge.migrationWindowEndsAt, now) > 0;
}

/** Statuses where the merge is in flight and should show a Merging badge. */
export function isMergeActive(
	merge: Pick<KeyMerge, 'status'> | null | undefined
): boolean {
	if (!merge) return false;
	return (
		merge.status === 'pending_multisig' ||
		merge.status === 'pending' ||
		merge.status === 'migrating'
	);
}

const STATUS_LABELS: Record<KeyMergeStatus, string> = {
	pending_multisig: 'Awaiting signatures',
	pending: 'Pending',
	migrating: 'Migrating',
	completed: 'Completed',
	cancelled: 'Cancelled',
	failed: 'Failed',
};

export function getMergeStatusLabel(status: KeyMergeStatus): string {
	return STATUS_LABELS[status] ?? status;
}

/** Stable payload signed by a multi-sig signer before submitting a merge. */
export function buildMergeSignPayload(input: {
	keyAId: string;
	keyBId: string;
	mergeRatioABps: number;
}): string {
	return JSON.stringify({
		action: 'initiate_key_merge',
		key_a_id: input.keyAId,
		key_b_id: input.keyBId,
		merge_ratio_a_bps: input.mergeRatioABps,
	});
}

/** Contract call payload for `initiate_merge` with both key IDs and ratio. */
export function buildInitiateKeyMergeCall(input: {
	keyAId: string;
	keyBId: string;
	mergeRatioABps: number;
}): {
	functionName: 'initiate_merge';
	args: {
		key_a_id: string;
		key_b_id: string;
		merge_ratio_a_bps: number;
	};
} {
	return {
		functionName: 'initiate_merge',
		args: {
			key_a_id: input.keyAId,
			key_b_id: input.keyBId,
			merge_ratio_a_bps: input.mergeRatioABps,
		},
	};
}

export interface MergeCandidateKey {
	id: string;
	name: string;
	symbol: string;
	supply: number;
	holderCount: number;
}

interface MergeDeployedKeyLike {
	id: string;
	creatorAddress?: string;
	metadata?: { name?: string; symbol?: string };
	analytics?: { holderCount?: number };
	creatorShareSupply?: number;
	supply?: number;
}

interface MergeKnownKeyLike {
	id: string;
	title?: string;
	name?: string;
	creatorShareSupply?: number;
	holderCount?: number;
}

/**
 * Builds the second-key selector options: only keys owned by `walletAddress`
 * (and never the current key itself).
 */
export function buildMergeCandidates(
	deployedKeys: MergeDeployedKeyLike[],
	walletAddress: string | null | undefined,
	excludeKeyId: string,
	knownKeys: MergeKnownKeyLike[] = []
): MergeCandidateKey[] {
	if (!walletAddress) return [];
	const knownById = new Map(knownKeys.map(key => [key.id, key]));

	return deployedKeys
		.filter(key => isOwnWallet(walletAddress, key.creatorAddress))
		.filter(key => key.id !== excludeKeyId)
		.map(key => {
			const known = knownById.get(key.id);
			return {
				id: key.id,
				name: key.metadata?.name || known?.title || known?.name || key.id,
				symbol: key.metadata?.symbol || '',
				supply:
					known?.creatorShareSupply ??
					key.creatorShareSupply ??
					key.supply ??
					0,
				holderCount: known?.holderCount ?? key.analytics?.holderCount ?? 0,
			};
		});
}
