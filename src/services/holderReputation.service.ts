import { BaseApiService, type APIResponse } from './api.service';
import {
	clampHolderScore,
	computeWeightedReputationScore,
	deriveRatingHistoryFromEntries,
	getLast20RatingHistory,
	type HolderRatingEntry,
	type KeyHolderReputation,
	type RatingHistoryPoint,
	type SubmitHolderRatingInput,
} from '@/utils/holderReputation.utils';

type RawRecord = Record<string, unknown>;

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

function toNonEmptyString(value: unknown): string | null {
	return typeof value === 'string' && value.trim().length > 0
		? value.trim()
		: null;
}

export function normalizeHolderRatingEntry(
	raw: unknown,
	keyId: string,
	index: number
): HolderRatingEntry | null {
	if (!raw || typeof raw !== 'object') return null;
	const source = raw as RawRecord;

	const walletAddress = toNonEmptyString(
		source.walletAddress ??
			source.wallet ??
			source.raterAddress ??
			source.address
	);
	const rawScore = toFiniteNumber(source.score ?? source.rating);
	if (!walletAddress || rawScore == null) return null;

	const rawWeight = toFiniteNumber(
		source.weight ?? source.keyBalance ?? source.balance ?? source.votingWeight
	);
	const createdAt =
		toNonEmptyString(
			source.createdAt ??
				source.created_at ??
				source.submittedAt ??
				source.timestamp
		) ?? new Date(0).toISOString();

	const id =
		toNonEmptyString(source.id ?? source.ratingId) ??
		`${keyId}:${walletAddress.toLowerCase()}:${createdAt}:${index}`;

	return {
		id,
		walletAddress,
		score: Math.round(clampHolderScore(rawScore) * 10) / 10,
		weight: rawWeight != null && rawWeight >= 0 ? rawWeight : 1,
		comment: toNonEmptyString(source.comment ?? source.review ?? source.text),
		createdAt,
	};
}

export function normalizeRatingHistoryPoint(
	raw: unknown
): RatingHistoryPoint | null {
	if (!raw || typeof raw !== 'object') return null;
	const source = raw as RawRecord;

	const rawScore = toFiniteNumber(
		source.score ?? source.weightedScore ?? source.rating
	);
	if (rawScore == null) return null;

	const timestamp =
		toNonEmptyString(
			source.timestamp ??
				source.createdAt ??
				source.created_at ??
				source.recordedAt
		) ?? new Date(0).toISOString();

	return {
		score: Math.round(clampHolderScore(rawScore) * 10) / 10,
		timestamp,
		ratingId: toNonEmptyString(source.ratingId ?? source.id) ?? undefined,
	};
}

export function normalizeKeyHolderReputation(
	raw: unknown,
	keyId: string
): KeyHolderReputation {
	const source =
		raw && typeof raw === 'object' ? (raw as RawRecord) : ({} as RawRecord);

	const rawRatingsList = Array.isArray(source.recentRatings)
		? source.recentRatings
		: Array.isArray(source.ratings)
			? source.ratings
			: Array.isArray(source.items)
				? source.items
				: [];

	const recentRatings = rawRatingsList
		.map((item, idx) => normalizeHolderRatingEntry(item, keyId, idx))
		.filter((entry): entry is HolderRatingEntry => entry !== null)
		.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

	const rawHistoryList = Array.isArray(source.history)
		? source.history
		: Array.isArray(source.ratingHistory)
			? source.ratingHistory
			: [];

	const normalizedHistory = rawHistoryList
		.map(normalizeRatingHistoryPoint)
		.filter((point): point is RatingHistoryPoint => point !== null);

	const history =
		normalizedHistory.length > 0
			? getLast20RatingHistory(normalizedHistory)
			: deriveRatingHistoryFromEntries(recentRatings);

	const rawWeightedScore = toFiniteNumber(
		source.weightedScore ?? source.score ?? source.currentScore
	);
	const weightedScore =
		rawWeightedScore != null
			? Math.round(clampHolderScore(rawWeightedScore) * 10) / 10
			: computeWeightedReputationScore(recentRatings);

	const rawTotal = toFiniteNumber(
		source.totalRatings ?? source.count ?? source.total
	);
	const totalRatings =
		rawTotal != null && rawTotal >= 0
			? Math.round(rawTotal)
			: recentRatings.length;

	return {
		keyId: toNonEmptyString(source.keyId) ?? keyId,
		weightedScore,
		totalRatings,
		history,
		recentRatings,
	};
}

/**
 * Service for key holder weighted reputation scores and rating submissions (#1672).
 *
 * API endpoints:
 * - `GET  /keys/:keyId/holder-reputation`
 * - `POST /keys/:keyId/holder-reputation/ratings`
 */
class HolderReputationService extends BaseApiService {
	async getHolderReputation(keyId: string): Promise<KeyHolderReputation> {
		try {
			const response = await this.api.get<APIResponse<unknown>>(
				`/keys/${encodeURIComponent(keyId)}/holder-reputation`
			);
			const payload =
				response.data &&
				typeof response.data === 'object' &&
				'data' in response.data
					? response.data.data
					: response.data;
			return normalizeKeyHolderReputation(payload, keyId);
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async submitHolderRating(
		input: SubmitHolderRatingInput
	): Promise<HolderRatingEntry> {
		const score = Math.round(clampHolderScore(input.score));
		const trimmedComment = input.comment?.trim();

		const body: {
			score: number;
			walletAddress: string;
			comment?: string;
		} = {
			score,
			walletAddress: input.walletAddress,
		};

		if (trimmedComment) {
			body.comment = trimmedComment;
		}

		try {
			const response = await this.api.post<APIResponse<unknown>>(
				`/keys/${encodeURIComponent(input.keyId)}/holder-reputation/ratings`,
				body
			);
			const payload =
				response.data &&
				typeof response.data === 'object' &&
				'data' in response.data
					? response.data.data
					: response.data;

			const normalized = normalizeHolderRatingEntry(payload, input.keyId, 0);
			if (normalized) return normalized;

			return {
				id: `${input.keyId}:${input.walletAddress.toLowerCase()}:${Date.now()}`,
				walletAddress: input.walletAddress,
				score,
				weight: 1,
				comment: trimmedComment || null,
				createdAt: new Date().toISOString(),
			};
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const holderReputationService = new HolderReputationService();
