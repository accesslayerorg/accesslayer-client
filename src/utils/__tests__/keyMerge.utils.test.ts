import { describe, expect, it } from 'vitest';
import {
	buildInitiateKeyMergeCall,
	buildMergeCandidates,
	buildMergeSignPayload,
	computeMergedSupply,
	DEFAULT_MERGE_RATIO_BPS,
	formatMergeRatio,
	getMergeRatioBreakdown,
	getMigrationProgressPercent,
	getMigrationRemainingMs,
	isMergeActive,
	parseMergeRatioBps,
	validateMergeRatioBps,
} from '@/utils/keyMerge.utils';

describe('key merge utilities (#1648)', () => {
	it('computes merged supply from the ratio input', () => {
		expect(
			computeMergedSupply({
				supplyA: 100,
				supplyB: 50,
				mergeRatioABps: 5000,
			})
		).toBe(100);

		expect(
			computeMergedSupply({
				supplyA: 100,
				supplyB: 50,
				mergeRatioABps: DEFAULT_MERGE_RATIO_BPS,
			})
		).toBe(150);

		expect(
			computeMergedSupply({
				supplyA: 120,
				supplyB: 80,
				mergeRatioABps: 12500,
			})
		).toBe(230);
	});

	it('returns a ratio breakdown with both key contributions', () => {
		const breakdown = getMergeRatioBreakdown({
			supplyA: 100,
			supplyB: 100,
			mergeRatioABps: 5000,
		});

		expect(breakdown.ratioA).toBe(0.5);
		expect(breakdown.ratioB).toBe(1);
		expect(breakdown.contributionA).toBe(50);
		expect(breakdown.contributionB).toBe(100);
		expect(breakdown.mergedSupply).toBe(150);
		expect(breakdown.shareA).toBeCloseTo(33.3333, 3);
		expect(breakdown.shareB).toBeCloseTo(66.6666, 3);
		expect(formatMergeRatio(5000)).toBe('0.5 : 1');
	});

	it('validates and parses ratio basis points', () => {
		expect(parseMergeRatioBps('5000')).toBe(5000);
		expect(parseMergeRatioBps('')).toBeNull();
		expect(parseMergeRatioBps('12.5')).toBeNull();
		expect(validateMergeRatioBps(10_000)).toBeNull();
		expect(validateMergeRatioBps(0)).toMatch(/at least/i);
		expect(validateMergeRatioBps(200_000)).toMatch(/cannot exceed/i);
	});

	it('calculates migration progress and remaining time', () => {
		expect(
			getMigrationProgressPercent({
				holdersMigratedA: 5,
				holdersTotalA: 10,
				holdersMigratedB: 5,
				holdersTotalB: 10,
			})
		).toBe(50);

		const now = Date.parse('2026-12-21T12:00:00.000Z');
		expect(
			getMigrationRemainingMs('2026-12-22T12:00:00.000Z', now)
		).toBe(24 * 60 * 60 * 1000);
		expect(
			getMigrationRemainingMs('2026-12-20T12:00:00.000Z', now)
		).toBe(0);
	});

	it('limits merge candidates to keys owned by the wallet', () => {
		const keys = [
			{
				id: 'key-a',
				creatorAddress: '0xAAA',
				metadata: { name: 'Alpha', symbol: 'ALP' },
				analytics: { holderCount: 4 },
			},
			{
				id: 'key-b',
				creatorAddress: '0xaaa',
				metadata: { name: 'Beta', symbol: 'BET' },
				analytics: { holderCount: 9 },
			},
			{
				id: 'key-c',
				creatorAddress: '0xbbb',
				metadata: { name: 'Other', symbol: 'OTH' },
				analytics: { holderCount: 2 },
			},
		];

		const candidates = buildMergeCandidates(keys, '0xAAA', 'key-a', [
			{ id: 'key-b', creatorShareSupply: 75, title: 'Beta' },
		]);

		expect(candidates).toHaveLength(1);
		expect(candidates[0]).toMatchObject({
			id: 'key-b',
			name: 'Beta',
			symbol: 'BET',
			supply: 75,
			holderCount: 9,
		});
	});

	it('builds the contract call and multi-sig payload with both key IDs and ratio', () => {
		const call = buildInitiateKeyMergeCall({
			keyAId: 'key-a',
			keyBId: 'key-b',
			mergeRatioABps: 7500,
		});
		expect(call).toEqual({
			functionName: 'initiate_merge',
			args: {
				key_a_id: 'key-a',
				key_b_id: 'key-b',
				merge_ratio_a_bps: 7500,
			},
		});

		expect(
			JSON.parse(
				buildMergeSignPayload({
					keyAId: 'key-a',
					keyBId: 'key-b',
					mergeRatioABps: 7500,
				})
			)
		).toEqual({
			action: 'initiate_key_merge',
			key_a_id: 'key-a',
			key_b_id: 'key-b',
			merge_ratio_a_bps: 7500,
		});
	});

	it('detects active merge statuses for the badge', () => {
		expect(isMergeActive({ status: 'migrating' })).toBe(true);
		expect(isMergeActive({ status: 'pending_multisig' })).toBe(true);
		expect(isMergeActive({ status: 'completed' })).toBe(false);
		expect(isMergeActive(null)).toBe(false);
	});
});
