import { STROOPS_PER_XLM } from '@/constants/stellar';
import { bpsToPercent, formatNumber } from '@/utils/numberFormat.utils';

/**
 * Normalized fee tier status for a creator key, returned by
 * `GET /keys/:id/fee-tier`. All volume/threshold values are in XLM.
 */
export interface KeyFeeTier {
	/** Active fee rate in basis points (e.g. 250 = 2.5%). */
	feeBps: number;
	/** Optional display name for the current tier (e.g. "Tier 2", "Silver"). */
	tierName?: string | null;
	/** Volume threshold (in XLM) that unlocked the current tier. */
	currentTierThreshold: number;
	/** Volume threshold (in XLM) required to unlock the next lower fee tier, or null at max tier. */
	nextTierThreshold: number | null;
	/** Optional fee rate in bps for the next lower fee tier. */
	nextTierFeeBps?: number | null;
	/** Key's rolling 24h trading volume in XLM. */
	volume24h: number;
	/** Connected user's 24h volume contribution in XLM, if available. */
	userVolume24h: number | null;
	/** Remaining 24h volume in XLM required to unlock the next tier, or null at max tier. */
	volumeGapToNextTier: number | null;
	/** True when the key has reached the highest volume / lowest fee tier. */
	isMaxTier: boolean;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as UnknownRecord)
		: null;
}

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : null;
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function toNonNegativeNumber(value: unknown): number | null {
	const num = toFiniteNumber(value);
	return num != null ? Math.max(0, num) : null;
}

function toNonEmptyString(value: unknown): string | null {
	return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/**
 * Resolves a volume/threshold field in XLM from either an XLM value or a
 * `*_stroops` alternative.
 */
function resolveVolumeXlm(
	xlmCandidates: unknown[],
	stroopsCandidates: unknown[] = []
): number | null {
	for (const candidate of xlmCandidates) {
		const parsed = toNonNegativeNumber(candidate);
		if (parsed != null) return parsed;
	}
	for (const candidate of stroopsCandidates) {
		const parsed = toNonNegativeNumber(candidate);
		if (parsed != null) return parsed / STROOPS_PER_XLM;
	}
	return null;
}

/**
 * Normalizes a raw `GET /keys/:id/fee-tier` response payload (snake_case,
 * camelCase, nested tier objects, or stroops variants) into a `KeyFeeTier`.
 * Returns `null` when the payload has no usable `fee_bps` / `feeBps`.
 */
export function normalizeKeyFeeTier(payload: unknown): KeyFeeTier | null {
	const raw = asRecord(payload);
	if (!raw) return null;

	const currentTierObj = asRecord(raw.current_tier ?? raw.currentTier);
	const nextTierObj = asRecord(raw.next_tier ?? raw.nextTier);

	const feeBps = toNonNegativeNumber(
		raw.fee_bps ??
			raw.feeBps ??
			raw.current_fee_bps ??
			raw.currentFeeBps ??
			currentTierObj?.fee_bps ??
			currentTierObj?.feeBps
	);

	if (feeBps == null) return null;

	const tierName = toNonEmptyString(
		raw.tier_name ??
			raw.tierName ??
			raw.current_tier_name ??
			raw.currentTierName ??
			raw.bracket_label ??
			raw.bracketLabel ??
			raw.label ??
			(typeof raw.tier === 'string' ? raw.tier : undefined) ??
			currentTierObj?.name ??
			currentTierObj?.label
	);

	const currentTierThreshold =
		resolveVolumeXlm(
			[
				raw.current_tier_threshold,
				raw.currentTierThreshold,
				raw.current_threshold,
				raw.currentThreshold,
				raw.tier_threshold,
				raw.tierThreshold,
				raw.min_volume,
				raw.minVolume,
				currentTierObj?.threshold,
				currentTierObj?.min_volume,
				currentTierObj?.minVolume,
				currentTierObj?.volumeXlm,
			],
			[
				raw.current_tier_threshold_stroops,
				raw.currentTierThresholdStroops,
				currentTierObj?.threshold_stroops,
				currentTierObj?.thresholdStroops,
			]
		) ?? 0;

	const explicitMaxTier = Boolean(
		raw.is_max_tier ??
			raw.isMaxTier ??
			raw.max_tier_reached ??
			raw.maxTierReached ??
			raw.at_max_tier ??
			raw.atMaxTier
	);

	const rawNextThreshold = explicitMaxTier
		? null
		: resolveVolumeXlm(
				[
					raw.next_tier_threshold,
					raw.nextTierThreshold,
					raw.next_threshold,
					raw.nextThreshold,
					raw.next_tier_volume,
					raw.nextTierVolume,
					nextTierObj?.threshold,
					nextTierObj?.min_volume,
					nextTierObj?.minVolume,
					nextTierObj?.volumeXlm,
				],
				[
					raw.next_tier_threshold_stroops,
					raw.nextTierThresholdStroops,
					nextTierObj?.threshold_stroops,
					nextTierObj?.thresholdStroops,
				]
			);

	const isMaxTier = explicitMaxTier || rawNextThreshold == null;
	const nextTierThreshold = isMaxTier ? null : rawNextThreshold;

	const nextTierFeeBps = isMaxTier
		? null
		: toNonNegativeNumber(
				raw.next_tier_fee_bps ??
					raw.nextTierFeeBps ??
					raw.next_fee_bps ??
					raw.nextFeeBps ??
					nextTierObj?.fee_bps ??
					nextTierObj?.feeBps
			);

	const volume24h =
		resolveVolumeXlm(
			[
				raw.volume_24h,
				raw.volume24h,
				raw.key_volume_24h,
				raw.keyVolume24h,
				raw.current_volume_24h,
				raw.currentVolume24h,
				raw.total_volume_24h,
				raw.totalVolume24h,
			],
			[
				raw.volume_24h_stroops,
				raw.volume24hStroops,
			]
		) ?? 0;

	const userVolume24h = resolveVolumeXlm(
		[
			raw.user_volume_24h,
			raw.userVolume24h,
			raw.user_24h_volume,
			raw.user24hVolume,
			raw.user_contribution_24h,
			raw.userContribution24h,
			raw.user_volume,
			raw.userVolume,
		],
		[
			raw.user_volume_24h_stroops,
			raw.userVolume24hStroops,
		]
	);

	const explicitGap = resolveVolumeXlm(
		[
			raw.volume_gap,
			raw.volumeGap,
			raw.volume_gap_to_next_tier,
			raw.volumeGapToNextTier,
			raw.volume_to_next_tier,
			raw.volumeToNextTier,
			raw.remaining_volume,
			raw.remainingVolume,
		],
		[
			raw.volume_gap_stroops,
			raw.volumeGapStroops,
		]
	);

	const volumeGapToNextTier = isMaxTier || nextTierThreshold == null
		? null
		: explicitGap ?? Math.max(0, nextTierThreshold - volume24h);

	return {
		feeBps,
		...(tierName ? { tierName } : {}),
		currentTierThreshold,
		nextTierThreshold,
		...(nextTierFeeBps != null ? { nextTierFeeBps } : {}),
		volume24h,
		userVolume24h,
		volumeGapToNextTier,
		isMaxTier,
	};
}

/**
 * Formats basis points as a percentage string (e.g. 250 -> "2.5%").
 */
export function formatFeeTierPercent(feeBps: number | null | undefined): string {
	return bpsToPercent(feeBps, { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

/**
 * Formats an XLM volume or tier threshold concisely (e.g. 2500 -> "2,500 XLM").
 */
export function formatFeeTierVolume(volumeXlm: number | null | undefined): string {
	if (volumeXlm == null || !Number.isFinite(volumeXlm)) return '—';
	return `${formatNumber(Math.max(0, volumeXlm), {
		maximumFractionDigits: 2,
		minimumFractionDigits: 0,
	})} XLM`;
}

/**
 * Computes the volume gap remaining to unlock the next lower fee tier.
 * Returns `null` when the max tier has already been reached.
 */
export function computeFeeTierVolumeGap(
	feeTier: Pick<
		KeyFeeTier,
		'isMaxTier' | 'nextTierThreshold' | 'volume24h' | 'volumeGapToNextTier'
	>
): number | null {
	if (feeTier.isMaxTier || feeTier.nextTierThreshold == null) {
		return null;
	}
	if (
		feeTier.volumeGapToNextTier != null &&
		Number.isFinite(feeTier.volumeGapToNextTier)
	) {
		return Math.max(0, feeTier.volumeGapToNextTier);
	}
	return Math.max(0, feeTier.nextTierThreshold - Math.max(0, feeTier.volume24h));
}

/**
 * Computes 24h volume progress percentage (0–100) from the current tier
 * threshold toward the next tier threshold. Returns 100 when max tier is reached.
 */
export function computeFeeTierProgressPercent(
	feeTier: Pick<
		KeyFeeTier,
		'isMaxTier' | 'currentTierThreshold' | 'nextTierThreshold' | 'volume24h'
	>
): number {
	if (feeTier.isMaxTier || feeTier.nextTierThreshold == null) {
		return 100;
	}

	const current = Math.max(0, feeTier.currentTierThreshold);
	const next = Math.max(0, feeTier.nextTierThreshold);
	const volume = Math.max(0, feeTier.volume24h);
	const span = next - current;

	if (span <= 0) {
		return volume >= next ? 100 : 0;
	}

	const ratio = ((volume - current) / span) * 100;
	const clamped = Math.min(100, Math.max(0, ratio));
	return Math.round(clamped * 100) / 100;
}
