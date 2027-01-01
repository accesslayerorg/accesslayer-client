/**
 * Fee split helpers for the trade confirmation modal (#1671).
 *
 * A trade fee is shared between three destinations: the protocol treasury,
 * creator earnings, and the LP reward pool. `GET /keys/:id/fee-split` returns
 * the split in basis points. These helpers normalize the payload into a config
 * whose shares always add up to 100%, then allocate the trade fee across the
 * three destinations with the largest-remainder method so the estimated
 * amounts add up to the exact total fee.
 */

export const FEE_SPLIT_BPS_TOTAL = 10_000;

export type FeeSplitDestinationId = 'treasury' | 'creator' | 'lpPool';

export interface FeeSplitConfig {
	/** Share sent to the protocol treasury, in basis points. */
	treasuryBps: number;
	/** Share paid out as creator earnings, in basis points. */
	creatorBps: number;
	/** Share sent to the LP reward pool, in basis points. */
	lpPoolBps: number;
}

export interface FeeSplitRow {
	id: FeeSplitDestinationId;
	label: string;
	/** Share of the fee in basis points. */
	bps: number;
	/** Share of the fee as a percentage (bps / 100). */
	percent: number;
	/** Estimated amount of the current total fee, in stroops. */
	amountStroops: number;
	/** Explanation shown in the row tooltip. */
	explanation: string;
}

export const FEE_SPLIT_LABELS: Record<FeeSplitDestinationId, string> = {
	treasury: 'Treasury',
	creator: 'Creator',
	lpPool: 'LP Pool',
};

export const FEE_SPLIT_EXPLANATIONS: Record<FeeSplitDestinationId, string> = {
	treasury:
		'Protocol treasury. It funds platform maintenance, network operations, and ecosystem development.',
	creator: "Creator earnings. Paid to this key's creator on every trade.",
	lpPool:
		'LP reward pool. It rewards liquidity providers who back this key’s market.',
};

const DESTINATION_ORDER: FeeSplitDestinationId[] = [
	'treasury',
	'creator',
	'lpPool',
];

const TREASURY_ALIASES = [
	'treasuryBps',
	'treasury_bps',
	'protocolTreasuryBps',
	'protocol_treasury_bps',
	'treasuryShareBps',
	'treasury_share_bps',
	'treasuryPercent',
	'treasury_percent',
	'treasuryPct',
	'treasury_pct',
	'protocolTreasuryPercent',
	'protocol_treasury_percent',
	'treasury',
	'protocolTreasury',
	'protocol_treasury',
];

const CREATOR_ALIASES = [
	'creatorBps',
	'creator_bps',
	'creatorEarningsBps',
	'creator_earnings_bps',
	'creatorRoyaltyBps',
	'creator_royalty_bps',
	'creatorShareBps',
	'creator_share_bps',
	'creatorPercent',
	'creator_percent',
	'creatorPct',
	'creator_pct',
	'creatorEarningsPercent',
	'creator_earnings_percent',
	'creatorRoyaltyPercent',
	'creator_royalty_percent',
	'creator',
	'creatorEarnings',
	'creator_earnings',
	'creatorRoyalty',
	'creator_royalty',
];

const LP_POOL_ALIASES = [
	'lpPoolBps',
	'lp_pool_bps',
	'lpRewardPoolBps',
	'lp_reward_pool_bps',
	'lpRewardBps',
	'lp_reward_bps',
	'lpBps',
	'lp_bps',
	'liquidityPoolBps',
	'liquidity_pool_bps',
	'lpPoolPercent',
	'lp_pool_percent',
	'lpPoolPct',
	'lp_pool_pct',
	'lpRewardPoolPercent',
	'lp_reward_pool_percent',
	'lpPercent',
	'lp_percent',
	'lpPct',
	'lp_pct',
	'lpPool',
	'lp_pool',
	'lpRewardPool',
	'lp_reward_pool',
	'lpReward',
	'lp_reward',
	'liquidityPool',
	'liquidity_pool',
	'lp',
];

const BPS_KEYS = [
	'bps',
	'shareBps',
	'share_bps',
	'basisPoints',
	'basis_points',
	'splitBps',
	'split_bps',
	'weightBps',
	'weight_bps',
];

const PERCENT_KEYS = [
	'percent',
	'percentage',
	'sharePercent',
	'share_percent',
	'pct',
	'share_pct',
];

const NESTED_CONTAINER_KEYS = [
	'feeSplit',
	'fee_split',
	'split',
	'config',
	'breakdown',
	'distribution',
	'allocations',
	'splits',
	'destinations',
	'rows',
];

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as UnknownRecord)
		: null;
}

function asFiniteNumber(value: unknown): number | null {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : null;
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function readBpsFromRecord(record: UnknownRecord): number | null {
	for (const key of BPS_KEYS) {
		const value = asFiniteNumber(record[key]);
		if (value != null) return value;
	}
	for (const key of PERCENT_KEYS) {
		const value = asFiniteNumber(record[key]);
		if (value != null) return value * 100;
	}
	return null;
}

function pickBps(source: UnknownRecord, aliases: string[]): number | null {
	for (const key of aliases) {
		const raw = source[key];
		if (raw == null) continue;

		const nested = asRecord(raw);
		if (nested) {
			const nestedBps = readBpsFromRecord(nested);
			if (nestedBps != null) return nestedBps;
			continue;
		}

		const value = asFiniteNumber(raw);
		if (value == null) continue;

		const isPercent = /(percent|pct)$/i.test(key);
		return isPercent ? value * 100 : value;
	}
	return null;
}

function normalizeDestinationName(
	value: unknown
): FeeSplitDestinationId | null {
	if (typeof value !== 'string') return null;
	const compact = value.toLowerCase().replace(/[^a-z]/g, '');
	if (
		['treasury', 'protocoltreasury', 'treasurypool', 'protocol'].includes(
			compact
		)
	) {
		return 'treasury';
	}
	if (
		[
			'creator',
			'creators',
			'creatorEarnings',
			'creatorearnings',
			'creatorroyalty',
			'royalty',
			'creatorshare',
		].includes(compact)
	) {
		return 'creator';
	}
	if (
		[
			'lp',
			'lppool',
			'lprewardpool',
			'lpreward',
			'lprewards',
			'liquiditypool',
			'liquidityproviders',
		].includes(compact)
	) {
		return 'lpPool';
	}
	return null;
}

function extractFromArray(items: unknown[]): FeeSplitConfig | null {
	const values: Partial<Record<FeeSplitDestinationId, number>> = {};
	const nameKeys = [
		'id',
		'name',
		'destination',
		'recipient',
		'label',
		'type',
		'key',
		'pool',
	];

	for (const item of items) {
		const record = asRecord(item);
		if (!record) continue;
		let destination: FeeSplitDestinationId | null = null;
		for (const key of nameKeys) {
			destination = normalizeDestinationName(record[key]);
			if (destination) break;
		}
		if (!destination) continue;
		const bps = readBpsFromRecord(record);
		if (bps != null) values[destination] = bps;
	}

	if (Object.keys(values).length === 0) return null;
	return normalizeFeeSplitTriplet(
		values.treasury ?? 0,
		values.creator ?? 0,
		values.lpPool ?? 0
	);
}

function extractConfig(payload: UnknownRecord): FeeSplitConfig | null {
	const treasury = pickBps(payload, TREASURY_ALIASES);
	const creator = pickBps(payload, CREATOR_ALIASES);
	const lpPool = pickBps(payload, LP_POOL_ALIASES);

	// Flat payload: a destination that is absent counts as 0 bps.
	if (treasury != null || creator != null || lpPool != null) {
		return normalizeFeeSplitTriplet(treasury ?? 0, creator ?? 0, lpPool ?? 0);
	}

	// Nested or array-shaped payloads.
	for (const key of NESTED_CONTAINER_KEYS) {
		const nested = payload[key];
		if (Array.isArray(nested)) {
			const fromArray = extractFromArray(nested);
			if (fromArray) return fromArray;
		} else {
			const record = asRecord(nested);
			if (record) {
				const fromRecord = extractConfig(record);
				if (fromRecord) return fromRecord;
			}
		}
	}

	return null;
}

/**
 * Turns a raw `GET /keys/:id/fee-split` payload into a valid split config.
 * Accepts camelCase or snake_case bps fields, percent fields, nested
 * destination objects, and split arrays. Returns `null` when no usable split
 * is present. Shares are always normalized to add up to exactly 10,000 bps.
 */
export function normalizeFeeSplitConfig(raw: unknown): FeeSplitConfig | null {
	if (Array.isArray(raw)) return extractFromArray(raw);
	const record = asRecord(raw);
	if (!record) return null;

	// Some endpoints wrap the payload in `{ data: ... }`.
	if ('data' in record && record.data != null) {
		const inner = normalizeFeeSplitConfig(record.data);
		if (inner) return inner;
	}

	return extractConfig(record);
}

/**
 * Validates a bps triplet and scales it to exactly 10,000 bps when needed.
 * Uses largest-remainder rounding so each share stays an integer and the
 * three percentages add up to exactly 100%.
 */
export function normalizeFeeSplitTriplet(
	treasury: number,
	creator: number,
	lpPool: number
): FeeSplitConfig | null {
	const safe = [treasury, creator, lpPool].map(value => {
		if (!Number.isFinite(value) || value <= 0) return 0;
		return Math.round(value);
	});
	const total = safe.reduce((sum, value) => sum + value, 0);
	if (total <= 0) return null;

	if (total === FEE_SPLIT_BPS_TOTAL) {
		return {
			treasuryBps: safe[0],
			creatorBps: safe[1],
			lpPoolBps: safe[2],
		};
	}

	const exact = safe.map(value => (value * FEE_SPLIT_BPS_TOTAL) / total);
	const floors = exact.map(value => Math.floor(value));
	let remainder =
		FEE_SPLIT_BPS_TOTAL - floors.reduce((sum, value) => sum + value, 0);

	const order = exact
		.map((value, index) => ({ index, fraction: value - floors[index] }))
		.sort((a, b) => b.fraction - a.fraction || a.index - b.index);

	let position = 0;
	while (remainder > 0) {
		floors[order[position % order.length].index] += 1;
		remainder -= 1;
		position += 1;
	}

	return {
		treasuryBps: floors[0],
		creatorBps: floors[1],
		lpPoolBps: floors[2],
	};
}

/**
 * Splits a total fee (in stroops) across the three destinations according to
 * the config. Uses integer largest-remainder allocation, so the row amounts
 * always add up to the exact total fee.
 */
export function computeFeeSplitRows(
	config: FeeSplitConfig | null | undefined,
	totalFeeStroops: number | null | undefined
): FeeSplitRow[] {
	if (!config) return [];

	const total =
		totalFeeStroops != null &&
		Number.isFinite(totalFeeStroops) &&
		totalFeeStroops > 0
			? Math.round(totalFeeStroops)
			: 0;

	const bpsValues: Record<FeeSplitDestinationId, number> = {
		treasury: config.treasuryBps,
		creator: config.creatorBps,
		lpPool: config.lpPoolBps,
	};

	const exact = DESTINATION_ORDER.map(
		id => (total * bpsValues[id]) / FEE_SPLIT_BPS_TOTAL
	);
	const amounts = exact.map(value => Math.floor(value));
	let remainder = total - amounts.reduce((sum, value) => sum + value, 0);

	const order = exact
		.map((value, index) => ({ index, fraction: value - amounts[index] }))
		.sort((a, b) => b.fraction - a.fraction || a.index - b.index);

	let position = 0;
	while (remainder > 0) {
		amounts[order[position % order.length].index] += 1;
		remainder -= 1;
		position += 1;
	}

	return DESTINATION_ORDER.map((id, index) => ({
		id,
		label: FEE_SPLIT_LABELS[id],
		bps: bpsValues[id],
		percent: bpsValues[id] / 100,
		amountStroops: amounts[index],
		explanation: FEE_SPLIT_EXPLANATIONS[id],
	}));
}
