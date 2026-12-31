export const HOLDER_REPUTATION_MIN_SCORE = 0;
export const HOLDER_REPUTATION_MAX_SCORE = 100;
export const HOLDER_REPUTATION_HISTORY_LIMIT = 20;
export const HOLDER_RATING_COMMENT_MAX_LENGTH = 500;

export interface HolderRatingEntry {
	id: string;
	walletAddress: string;
	/** Holder-submitted score on a 0–100 scale. */
	score: number;
	/** Voting weight of this rating (e.g. key balance at submission). */
	weight: number;
	/** Optional written comment from the holder. */
	comment?: string | null;
	/** ISO 8601 timestamp when the rating was submitted. */
	createdAt: string;
}

export interface RatingHistoryPoint {
	/** Weighted or submitted score on a 0–100 scale. */
	score: number;
	/** ISO 8601 timestamp for this history point. */
	timestamp: string;
	/** Optional rating identifier. */
	ratingId?: string;
}

export interface KeyHolderReputation {
	keyId: string;
	/** Current weighted reputation score out of 100. */
	weightedScore: number;
	/** Total number of ratings contributing to the score. */
	totalRatings: number;
	/** Chronological rating history (up to the last 20 submissions). */
	history: RatingHistoryPoint[];
	/** Recent holder ratings sorted newest-first. */
	recentRatings: HolderRatingEntry[];
}

export interface SubmitHolderRatingInput {
	keyId: string;
	walletAddress: string;
	/** Score on a 0–100 scale. */
	score: number;
	/** Optional comment accompanying the rating. */
	comment?: string;
}

export type HolderReputationTier = 'excellent' | 'good' | 'fair' | 'poor';
export type RatingTrendDirection = 'up' | 'down' | 'flat';

export interface RatingTrendSummary {
	direction: RatingTrendDirection;
	delta: number;
	firstScore: number | null;
	latestScore: number | null;
}

/** Clamps any numeric score into the valid [0, 100] range. */
export function clampHolderScore(value: number | null | undefined): number {
	if (value == null || !Number.isFinite(value)) return 0;
	return Math.min(
		HOLDER_REPUTATION_MAX_SCORE,
		Math.max(HOLDER_REPUTATION_MIN_SCORE, value)
	);
}

/**
 * Computes the weighted reputation score (0–100) across holder ratings.
 * Each entry contributes `score * weight`; entries with non-positive or
 * non-finite weights are excluded. Returns 0 when no valid weighted ratings exist.
 */
export function computeWeightedReputationScore(
	ratings: ReadonlyArray<Pick<HolderRatingEntry, 'score' | 'weight'>>
): number {
	let weightedSum = 0;
	let totalWeight = 0;

	for (const entry of ratings) {
		if (!Number.isFinite(entry.score) || !Number.isFinite(entry.weight)) {
			continue;
		}
		if (entry.weight <= 0) continue;

		weightedSum += clampHolderScore(entry.score) * entry.weight;
		totalWeight += entry.weight;
	}

	if (totalWeight <= 0) return 0;
	return Math.round((weightedSum / totalWeight) * 10) / 10;
}

/** Maps a 0–100 score proportionally onto a 0–5 star scale. */
export function scoreToStarRating(score: number | null | undefined): number {
	const clamped = clampHolderScore(score);
	return Math.round((clamped / 20) * 100) / 100;
}

/**
 * Computes exact per-star fill fractions (in [0, 1]) for a 5-star visual
 * representing a 0–100 weighted reputation score.
 */
export function getStarFillFractions(
	score: number | null | undefined
): [number, number, number, number, number] {
	const stars = scoreToStarRating(score);
	const fractions = Array.from({ length: 5 }, (_, index) => {
		const fill = Math.min(1, Math.max(0, stars - index));
		return Math.round(fill * 100) / 100;
	});
	return fractions as [number, number, number, number, number];
}

export function getHolderReputationTier(score: number): HolderReputationTier {
	const clamped = clampHolderScore(score);
	if (clamped >= 80) return 'excellent';
	if (clamped >= 60) return 'good';
	if (clamped >= 40) return 'fair';
	return 'poor';
}

export function formatHolderScore(score: number | null | undefined): string {
	if (score == null || !Number.isFinite(score)) return '—';
	const clamped = Math.round(clampHolderScore(score) * 10) / 10;
	return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1);
}

export function formatRatingWeight(weight: number | null | undefined): string {
	if (weight == null || !Number.isFinite(weight) || weight < 0) return '0';
	return new Intl.NumberFormat('en-US', {
		maximumFractionDigits: 2,
	}).format(weight);
}

export function truncateWalletAddress(address: string): string {
	const trimmed = address.trim();
	if (trimmed.length <= 10) return trimmed;
	return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

function parseTimestampMs(iso: string): number {
	const ms = Date.parse(iso);
	return Number.isFinite(ms) ? ms : 0;
}

/**
 * Orders rating history chronologically (oldest -> newest) and returns
 * at most the last 20 submissions for sparkline rendering.
 */
export function getLast20RatingHistory(
	history: ReadonlyArray<RatingHistoryPoint>
): RatingHistoryPoint[] {
	if (history.length === 0) return [];

	return history
		.map((point, index) => ({
			point: {
				...point,
				score: clampHolderScore(point.score),
			},
			ms: parseTimestampMs(point.timestamp),
			index,
		}))
		.sort((a, b) => a.ms - b.ms || a.index - b.index)
		.slice(-HOLDER_REPUTATION_HISTORY_LIMIT)
		.map(item => item.point);
}

/**
 * Derives a chronological running weighted score series from rating entries
 * when an API response omits an explicit `history` array.
 */
export function deriveRatingHistoryFromEntries(
	ratings: ReadonlyArray<HolderRatingEntry>
): RatingHistoryPoint[] {
	if (ratings.length === 0) return [];

	const chronological = ratings
		.map((entry, index) => ({
			entry,
			ms: parseTimestampMs(entry.createdAt),
			index,
		}))
		.sort((a, b) => a.ms - b.ms || a.index - b.index)
		.map(item => item.entry);

	let runningWeightedSum = 0;
	let runningWeight = 0;

	const series: RatingHistoryPoint[] = chronological.map(entry => {
		const safeScore = clampHolderScore(entry.score);
		const safeWeight =
			Number.isFinite(entry.weight) && entry.weight > 0 ? entry.weight : 1;
		runningWeightedSum += safeScore * safeWeight;
		runningWeight += safeWeight;
		return {
			score: Math.round((runningWeightedSum / runningWeight) * 10) / 10,
			timestamp: entry.createdAt,
			ratingId: entry.id,
		};
	});

	return series.slice(-HOLDER_REPUTATION_HISTORY_LIMIT);
}

/** Summarizes the direction and delta across a sparkline series. */
export function getRatingTrendSummary(
	points: ReadonlyArray<RatingHistoryPoint>
): RatingTrendSummary {
	if (points.length === 0) {
		return {
			direction: 'flat',
			delta: 0,
			firstScore: null,
			latestScore: null,
		};
	}

	const firstScore = clampHolderScore(points[0].score);
	const latestScore = clampHolderScore(points[points.length - 1].score);
	const delta = Math.round((latestScore - firstScore) * 10) / 10;

	return {
		direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
		delta,
		firstScore,
		latestScore,
	};
}

/**
 * A wallet is eligible to submit a reputation rating only when connected
 * and holding a positive balance (`keyBalance > 0`) for this key.
 */
export function isEligibleHolderToRate(
	walletAddress: string | null | undefined,
	keyBalance: number | null | undefined
): boolean {
	if (!walletAddress || !walletAddress.trim()) return false;
	if (keyBalance == null || !Number.isFinite(keyBalance)) return false;
	return keyBalance > 0;
}
