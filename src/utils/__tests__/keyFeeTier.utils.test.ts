import { describe, expect, it } from 'vitest';
import {
	computeFeeTierProgressPercent,
	computeFeeTierVolumeGap,
	formatFeeTierPercent,
	formatFeeTierVolume,
	normalizeKeyFeeTier,
} from '@/utils/keyFeeTier.utils';

describe('keyFeeTier.utils', () => {
	describe('normalizeKeyFeeTier', () => {
		it('normalizes snake_case payload from GET /keys/:id/fee-tier', () => {
			const tier = normalizeKeyFeeTier({
				fee_bps: 250,
				tier_name: 'Silver',
				current_tier_threshold: 1000,
				next_tier_threshold: 5000,
				next_tier_fee_bps: 150,
				volume_24h: 2500,
				user_volume_24h: 400,
			});

			expect(tier).toEqual({
				feeBps: 250,
				tierName: 'Silver',
				currentTierThreshold: 1000,
				nextTierThreshold: 5000,
				nextTierFeeBps: 150,
				volume24h: 2500,
				userVolume24h: 400,
				volumeGapToNextTier: 2500,
				isMaxTier: false,
			});
		});

		it('normalizes camelCase and nested tier payloads', () => {
			const tier = normalizeKeyFeeTier({
				currentTier: { feeBps: 150, threshold: 5000, name: 'Gold' },
				nextTier: { feeBps: 75, threshold: 15000 },
				volume24h: 10000,
				userVolume24h: 1200,
			});

			expect(tier).toEqual({
				feeBps: 150,
				tierName: 'Gold',
				currentTierThreshold: 5000,
				nextTierThreshold: 15000,
				nextTierFeeBps: 75,
				volume24h: 10000,
				userVolume24h: 1200,
				volumeGapToNextTier: 5000,
				isMaxTier: false,
			});
		});

		it('converts stroops variants to XLM', () => {
			const tier = normalizeKeyFeeTier({
				fee_bps: 200,
				current_tier_threshold_stroops: 10_000_000_000, // 1,000 XLM
				next_tier_threshold_stroops: 50_000_000_000, // 5,000 XLM
				volume_24h_stroops: 30_000_000_000, // 3,000 XLM
				user_volume_24h_stroops: 5_000_000_000, // 500 XLM
			});

			expect(tier).toEqual({
				feeBps: 200,
				currentTierThreshold: 1000,
				nextTierThreshold: 5000,
				volume24h: 3000,
				userVolume24h: 500,
				volumeGapToNextTier: 2000,
				isMaxTier: false,
			});
		});

		it('marks max tier when next_tier_threshold is null or is_max_tier is true', () => {
			const noNext = normalizeKeyFeeTier({
				fee_bps: 50,
				current_tier_threshold: 25000,
				next_tier_threshold: null,
				volume_24h: 40000,
				user_volume_24h: 3500,
			});
			expect(noNext).toEqual({
				feeBps: 50,
				currentTierThreshold: 25000,
				nextTierThreshold: null,
				volume24h: 40000,
				userVolume24h: 3500,
				volumeGapToNextTier: null,
				isMaxTier: true,
			});

			const explicitMax = normalizeKeyFeeTier({
				fee_bps: 50,
				current_tier_threshold: 25000,
				next_tier_threshold: 50000,
				is_max_tier: true,
				volume_24h: 30000,
			});
			expect(explicitMax?.isMaxTier).toBe(true);
			expect(explicitMax?.nextTierThreshold).toBeNull();
			expect(explicitMax?.volumeGapToNextTier).toBeNull();
		});

		it('returns null for nullish or invalid payloads missing fee_bps', () => {
			expect(normalizeKeyFeeTier(null)).toBeNull();
			expect(normalizeKeyFeeTier(undefined)).toBeNull();
			expect(normalizeKeyFeeTier({})).toBeNull();
			expect(normalizeKeyFeeTier({ volume_24h: 100 })).toBeNull();
		});
	});

	describe('formatFeeTierPercent & formatFeeTierVolume', () => {
		it('converts basis points to percentage strings accurately', () => {
			expect(formatFeeTierPercent(250)).toBe('2.5%');
			expect(formatFeeTierPercent(500)).toBe('5%');
			expect(formatFeeTierPercent(75)).toBe('0.75%');
			expect(formatFeeTierPercent(0)).toBe('0%');
			expect(formatFeeTierPercent(null)).toBe('—');
		});

		it('formats XLM volumes cleanly', () => {
			expect(formatFeeTierVolume(0)).toBe('0 XLM');
			expect(formatFeeTierVolume(2500)).toBe('2,500 XLM');
			expect(formatFeeTierVolume(1234.56)).toBe('1,234.56 XLM');
			expect(formatFeeTierVolume(null)).toBe('—');
		});
	});

	describe('computeFeeTierVolumeGap', () => {
		it('calculates remaining volume to next tier and clamps at 0', () => {
			expect(
				computeFeeTierVolumeGap({
					isMaxTier: false,
					nextTierThreshold: 5000,
					volume24h: 2200,
					volumeGapToNextTier: null,
				})
			).toBe(2800);

			expect(
				computeFeeTierVolumeGap({
					isMaxTier: false,
					nextTierThreshold: 5000,
					volume24h: 6000,
					volumeGapToNextTier: null,
				})
			).toBe(0);
		});

		it('returns null when max tier is reached', () => {
			expect(
				computeFeeTierVolumeGap({
					isMaxTier: true,
					nextTierThreshold: null,
					volume24h: 30000,
					volumeGapToNextTier: null,
				})
			).toBeNull();
		});
	});

	describe('computeFeeTierProgressPercent', () => {
		it('computes accurate proportion between current and next tier thresholds', () => {
			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 0,
					nextTierThreshold: 1000,
					volume24h: 250,
				})
			).toBe(25);

			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 1000,
					nextTierThreshold: 5000,
					volume24h: 3000,
				})
			).toBe(50);
		});

		it('clamps below current threshold to 0 and above next threshold to 100', () => {
			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 1000,
					nextTierThreshold: 5000,
					volume24h: 500,
				})
			).toBe(0);

			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 1000,
					nextTierThreshold: 5000,
					volume24h: 6500,
				})
			).toBe(100);
		});

		it('returns 100 when max tier is reached or nextTierThreshold is null', () => {
			expect(
				computeFeeTierProgressPercent({
					isMaxTier: true,
					currentTierThreshold: 25000,
					nextTierThreshold: null,
					volume24h: 25000,
				})
			).toBe(100);
		});

		it('guards against degenerate thresholds where next <= current', () => {
			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 5000,
					nextTierThreshold: 5000,
					volume24h: 5000,
				})
			).toBe(100);

			expect(
				computeFeeTierProgressPercent({
					isMaxTier: false,
					currentTierThreshold: 5000,
					nextTierThreshold: 5000,
					volume24h: 1000,
				})
			).toBe(0);
		});
	});
});
