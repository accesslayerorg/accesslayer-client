import { describe, expect, it } from 'vitest';
import {
	HOLDER_REPUTATION_HISTORY_LIMIT,
	clampHolderScore,
	computeWeightedReputationScore,
	deriveRatingHistoryFromEntries,
	formatHolderScore,
	formatRatingWeight,
	getHolderReputationTier,
	getLast20RatingHistory,
	getRatingTrendSummary,
	getStarFillFractions,
	isEligibleHolderToRate,
	scoreToStarRating,
	truncateWalletAddress,
} from '@/utils/holderReputation.utils';

describe('holderReputation.utils', () => {
	describe('clampHolderScore', () => {
		it('clamps scores into [0, 100] and handles non-finite inputs', () => {
			expect(clampHolderScore(-15)).toBe(0);
			expect(clampHolderScore(140)).toBe(100);
			expect(clampHolderScore(73.5)).toBe(73.5);
			expect(clampHolderScore(NaN)).toBe(0);
			expect(clampHolderScore(undefined)).toBe(0);
			expect(clampHolderScore(null)).toBe(0);
		});
	});

	describe('computeWeightedReputationScore', () => {
		it('computes accurate weighted average across ratings with different weights', () => {
			// (90 * 3 + 50 * 1) / (3 + 1) = 320 / 4 = 80
			expect(
				computeWeightedReputationScore([
					{ score: 90, weight: 3 },
					{ score: 50, weight: 1 },
				])
			).toBe(80);

			// (100 * 10 + 60 * 5 + 80 * 5) / 20 = 1700 / 20 = 85
			expect(
				computeWeightedReputationScore([
					{ score: 100, weight: 10 },
					{ score: 60, weight: 5 },
					{ score: 80, weight: 5 },
				])
			).toBe(85);
		});

		it('rounds fractional weighted scores to 1 decimal place', () => {
			// (100 * 2 + 50 * 1) / 3 = 83.333... -> 83.3
			expect(
				computeWeightedReputationScore([
					{ score: 100, weight: 2 },
					{ score: 50, weight: 1 },
				])
			).toBe(83.3);
		});

		it('ignores zero or negative weights and returns 0 when empty', () => {
			expect(computeWeightedReputationScore([])).toBe(0);
			expect(
				computeWeightedReputationScore([
					{ score: 90, weight: 0 },
					{ score: 80, weight: -2 },
				])
			).toBe(0);
			expect(
				computeWeightedReputationScore([
					{ score: 100, weight: 0 },
					{ score: 70, weight: 4 },
				])
			).toBe(70);
		});
	});

	describe('star rating conversion', () => {
		it('maps 0-100 scores accurately to 0-5 stars and per-star fills', () => {
			expect(scoreToStarRating(0)).toBe(0);
			expect(scoreToStarRating(50)).toBe(2.5);
			expect(scoreToStarRating(85)).toBe(4.25);
			expect(scoreToStarRating(100)).toBe(5);

			expect(getStarFillFractions(0)).toEqual([0, 0, 0, 0, 0]);
			expect(getStarFillFractions(50)).toEqual([1, 1, 0.5, 0, 0]);
			expect(getStarFillFractions(85)).toEqual([1, 1, 1, 1, 0.25]);
			expect(getStarFillFractions(100)).toEqual([1, 1, 1, 1, 1]);
		});
	});

	describe('getLast20RatingHistory and trend summary', () => {
		it('sorts chronologically and keeps only the last 20 submissions', () => {
			const input = Array.from({ length: 25 }, (_, i) => ({
				score: 50 + i,
				timestamp: new Date(Date.UTC(2026, 0, 25 - i)).toISOString(),
				ratingId: `r-${25 - i}`,
			}));

			const result = getLast20RatingHistory(input);
			expect(result).toHaveLength(HOLDER_REPUTATION_HISTORY_LIMIT);
			expect(result[0]?.ratingId).toBe('r-6');
			expect(result[result.length - 1]?.ratingId).toBe('r-25');
		});

		it('computes upward, downward, and flat trend summaries accurately', () => {
			expect(
				getRatingTrendSummary([
					{ score: 60, timestamp: '2026-01-01T00:00:00Z' },
					{ score: 84, timestamp: '2026-01-02T00:00:00Z' },
				])
			).toEqual({
				direction: 'up',
				delta: 24,
				firstScore: 60,
				latestScore: 84,
			});

			expect(
				getRatingTrendSummary([
					{ score: 80, timestamp: '2026-01-01T00:00:00Z' },
					{ score: 65.5, timestamp: '2026-01-02T00:00:00Z' },
				])
			).toEqual({
				direction: 'down',
				delta: -14.5,
				firstScore: 80,
				latestScore: 65.5,
			});

			expect(
				getRatingTrendSummary([
					{ score: 75, timestamp: '2026-01-01T00:00:00Z' },
					{ score: 75, timestamp: '2026-01-02T00:00:00Z' },
				])
			).toEqual({
				direction: 'flat',
				delta: 0,
				firstScore: 75,
				latestScore: 75,
			});
		});

		it('derives chronological running weighted score trend from rating entries', () => {
			const derived = deriveRatingHistoryFromEntries([
				{
					id: 'r2',
					walletAddress: 'GSECOND',
					score: 100,
					weight: 3,
					createdAt: '2026-01-02T00:00:00Z',
				},
				{
					id: 'r1',
					walletAddress: 'GFIRST',
					score: 60,
					weight: 1,
					createdAt: '2026-01-01T00:00:00Z',
				},
			]);

			// First point: 60; second point: (60*1 + 100*3) / 4 = 90
			expect(derived).toEqual([
				{ score: 60, timestamp: '2026-01-01T00:00:00Z', ratingId: 'r1' },
				{ score: 90, timestamp: '2026-01-02T00:00:00Z', ratingId: 'r2' },
			]);
		});
	});

	describe('eligibility and formatting helpers', () => {
		it('enforces keyBalance > 0 and connected wallet for rating eligibility', () => {
			expect(isEligibleHolderToRate('GABC1234567890', 1)).toBe(true);
			expect(isEligibleHolderToRate('GABC1234567890', 0.5)).toBe(true);
			expect(isEligibleHolderToRate('GABC1234567890', 0)).toBe(false);
			expect(isEligibleHolderToRate('GABC1234567890', -1)).toBe(false);
			expect(isEligibleHolderToRate('', 5)).toBe(false);
			expect(isEligibleHolderToRate(undefined, 5)).toBe(false);
		});

		it('formats scores, weights, tiers, and wallet addresses', () => {
			expect(formatHolderScore(85)).toBe('85');
			expect(formatHolderScore(87.5)).toBe('87.5');
			expect(formatHolderScore(null)).toBe('—');
			expect(formatRatingWeight(1250)).toBe('1,250');
			expect(formatRatingWeight(2.5)).toBe('2.5');
			expect(getHolderReputationTier(82)).toBe('excellent');
			expect(getHolderReputationTier(65)).toBe('good');
			expect(getHolderReputationTier(45)).toBe('fair');
			expect(getHolderReputationTier(20)).toBe('poor');
			expect(truncateWalletAddress('GABCDEFGH123456789WXYZ')).toBe(
				'GABC...WXYZ'
			);
		});
	});
});
