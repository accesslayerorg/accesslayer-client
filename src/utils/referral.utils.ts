/**
 * Referral programme helpers for the referral dashboard (#963).
 *
 * A referrer earns a share of the trading fee on their referred wallet's
 * *first* trade only. This module holds the link builder, the reward
 * aggregation math, and the programme-terms copy so the dashboard, the share
 * button, and the terms section all read from one source.
 *
 * All amounts are in XLM — the unit the referral API reports fees in.
 */

import type {
	ReferralSummary,
	ReferredWallet,
} from '@/services/referral.service';

/**
 * Share of a referred wallet's first-trade fee paid to the referrer, in basis
 * points (500 = 5%). Used as the fallback when the API does not report
 * `rewardBps`, and quoted in the programme-terms section.
 */
export const DEFAULT_REFERRAL_REWARD_BPS = 500;

/** Query parameter carrying the referrer's wallet on a shared link. */
export const REFERRAL_QUERY_PARAM = 'ref';

export interface ReferralLinkOptions {
	/** Referrer's wallet address. */
	wallet: string;
	/** Optional key id to deep-link a specific creator key. */
	keyId?: string | null;
	/** Origin to build an absolute link against. Defaults to `window.location.origin`. */
	origin?: string;
}

/**
 * Builds the shareable referral link for a wallet.
 *
 * Returns an empty string when no wallet is known so callers never render a
 * broken `?ref=` link for a disconnected user.
 */
export function buildReferralLink({
	wallet,
	keyId,
	origin,
}: ReferralLinkOptions): string {
	const trimmedWallet = wallet?.trim() ?? '';
	if (!trimmedWallet) return '';

	const base =
		origin ??
		(typeof window !== 'undefined' && window.location?.origin
			? window.location.origin
			: '');

	const path = keyId ? `/keys/${keyId}` : '/';
	const params = new URLSearchParams();
	params.set(REFERRAL_QUERY_PARAM, trimmedWallet);

	return `${base}${path}?${params.toString()}`;
}

export interface CreatorKeyReferralLinkOptions {
	creatorId: string;
	wallet?: string | null;
	origin?: string;
}

/**
 * Builds the referral-linked URL for a creator key page (#1050).
 *
 * If a wallet address is provided, appends the referral query parameter (`?ref=<wallet>`).
 * If no wallet is provided, returns the direct creator page URL.
 */
export function buildCreatorKeyReferralLink({
	creatorId,
	wallet,
	origin,
}: CreatorKeyReferralLinkOptions): string {
	const base =
		origin ??
		(typeof window !== 'undefined' && window.location?.origin
			? window.location.origin
			: 'https://accesslayer.app');
	const cleanBase = base.replace(/\/+$/, '');
	const path = `/creator/${encodeURIComponent(creatorId)}`;
	const trimmedWallet = wallet?.trim() ?? '';
	if (!trimmedWallet) {
		return `${cleanBase}${path}`;
	}
	const params = new URLSearchParams();
	params.set(REFERRAL_QUERY_PARAM, trimmedWallet);
	return `${cleanBase}${path}?${params.toString()}`;
}

export interface CreatorProfileReferralLinkOptions {
	handle: string;
	wallet?: string | null;
	origin?: string;
}

/** Builds the public creator profile URL with an optional referrer wallet. */
export function buildCreatorProfileReferralLink({
	handle,
	wallet,
	origin,
}: CreatorProfileReferralLinkOptions): string {
	const base =
		origin ??
		(typeof window !== 'undefined' && window.location?.origin
			? window.location.origin
			: 'https://accesslayer.app');
	const cleanBase = base.replace(/\/+$/, '');
	const path = `/creators/${encodeURIComponent(handle)}`;
	const trimmedWallet = wallet?.trim() ?? '';
	if (!trimmedWallet) return `${cleanBase}${path}`;
	const params = new URLSearchParams();
	params.set(REFERRAL_QUERY_PARAM, trimmedWallet);
	return `${cleanBase}${path}?${params.toString()}`;
}

/** Plain-text share caption used by the share button. */
export function buildReferralShareText(link: string): string {
	return `Join AccessLayer with my link and start trading creator keys: ${link}`;
}

export interface ReferralEarnings {
	/** Lifetime referral fees earned, in XLM. */
	totalEarnedXlm: number;
	/** Earned but not yet withdrawn, in XLM. */
	pendingXlm: number;
	/** Already withdrawn, in XLM. */
	claimedXlm: number;
	/** Referrer's share of a referred wallet's first-trade fee, in bps. */
	rewardBps: number;
	/** Number of wallets that joined through the referrer's links. */
	referredCount: number;
	/** Number of referred wallets that have completed a first trade. */
	convertedCount: number;
	/** Whether there is a non-zero balance available to claim. */
	hasClaimable: boolean;
}

function toNonNegative(value: number | null | undefined): number {
	if (value == null || !Number.isFinite(value) || value <= 0) return 0;
	return value;
}

/**
 * Aggregates a referral summary into the figures the earnings tracker renders.
 *
 * When the API does not report a pending balance, it is derived as
 * `totalEarned - claimed` so the tracker never shows a blank pending figure.
 */
export function aggregateReferralEarnings(
	summary: ReferralSummary | null | undefined
): ReferralEarnings {
	const totalEarnedXlm = toNonNegative(summary?.totalEarnedXlm);
	const claimedXlm = toNonNegative(summary?.claimedXlm);
	const pendingXlm =
		summary?.pendingXlm != null
			? toNonNegative(summary.pendingXlm)
			: Math.max(0, totalEarnedXlm - claimedXlm);

	const rewardBps =
		summary?.rewardBps != null && Number.isFinite(summary.rewardBps)
			? Math.abs(summary.rewardBps)
			: DEFAULT_REFERRAL_REWARD_BPS;

	return {
		totalEarnedXlm,
		pendingXlm,
		claimedXlm,
		rewardBps,
		referredCount: toNonNegative(summary?.referredCount),
		convertedCount: toNonNegative(summary?.convertedCount),
		hasClaimable: pendingXlm > 0,
	};
}

/**
 * Sums the per-wallet referral fees across a page of referred wallets.
 *
 * Used as a cross-check against the API's aggregate `totalEarnedXlm` so the
 * dashboard can reconcile the two.
 */
export function sumReferralRewards(
	wallets: Array<ReferredWallet | null | undefined>
): number {
	return wallets.reduce<number>((total, wallet) => {
		if (!wallet || wallet.rewardClaimed) return total;
		return total + toNonNegative(wallet.rewardXlm);
	}, 0);
}

/** Human-readable label for a referred wallet's lifecycle status. */
export function describeReferredWalletStatus(
	wallet: ReferredWallet | null | undefined
): string {
	if (!wallet) return 'Unknown';
	switch (wallet.status) {
		case 'rewarded':
			return 'Reward earned';
		case 'traded':
			return 'First trade done';
		case 'joined':
		default:
			return 'Joined — no trade yet';
	}
}

/** Ordered programme-terms rows explaining the fee structure. */
export function buildReferralTerms(rewardBps: number): string[] {
	const sharePercent = (rewardBps / 100).toFixed(
		rewardBps % 100 === 0 ? 0 : 1
	);

	return [
		`You earn ${sharePercent}% of the trading fee on the first trade of every wallet you refer.`,
		'Only the first trade counts. Later trades by the same wallet do not earn a referral reward.',
		'Rewards accrue in XLM and can be withdrawn at any time from this dashboard.',
		'Wallets that join but never trade do not earn a reward, but they still count towards your referral total.',
	];
}

// ---------------------------------------------------------------------------
// Tier breakdown + earnings ledger (#1119)
// ---------------------------------------------------------------------------

/** Referral-network depths surfaced on the dashboard. */
export const REFERRAL_TIERS = [1, 2, 3] as const;

export type ReferralTier = (typeof REFERRAL_TIERS)[number];

/** Number of referred wallets per tier. */
export type ReferralTierCounts = Record<ReferralTier, number>;

/**
 * Normalises a wallet's referral depth onto a supported tier. Missing,
 * invalid, or out-of-range values fall back to Tier 1 — a referrer's direct
 * introductions are the default depth.
 */
export function resolveReferralTier(
	wallet: ReferredWallet | null | undefined
): ReferralTier {
	const tier = wallet?.tier;
	if (tier == null || !Number.isFinite(tier)) return 1;
	const rounded = Math.round(tier) as ReferralTier;
	if (REFERRAL_TIERS.includes(rounded)) return rounded;
	return 1;
}

/** Counts referred wallets per tier (Tier 1 / 2 / 3). */
export function countReferralTiers(
	wallets: Array<ReferredWallet | null | undefined>
): ReferralTierCounts {
	const counts: ReferralTierCounts = { 1: 0, 2: 0, 3: 0 };
	for (const wallet of wallets) {
		if (!wallet) continue;
		counts[resolveReferralTier(wallet)] += 1;
	}
	return counts;
}

/**
 * Shortens a wallet address for dense table cells: first four and last four
 * characters joined by an ellipsis. Short addresses are returned unchanged.
 */
export function truncateWalletAddress(
	address: string | null | undefined
): string {
	const trimmed = address?.trim() ?? '';
	if (!trimmed) return '';
	if (trimmed.length <= 10) return trimmed;
	return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

/** One row of the referral earnings ledger. */
export interface ReferralEarningRow {
	/** Stable key for list rendering. */
	id: string;
	/** ISO timestamp the earning was credited (first trade, else join date). */
	date: string;
	/** Source wallet address, as returned by the API. */
	sourceWallet: string;
	/** Referral-network depth the earning was credited at. */
	tier: ReferralTier;
	/** Fee earned from this wallet's first trade, in XLM. */
	amountXlm: number;
	/** Whether this earning has already been claimed. */
	claimed: boolean;
}

/**
 * Builds the earnings ledger (date, source wallet, tier, amount) from the
 * referred-wallet list, sorted by date descending.
 *
 * Only wallets that actually earned a reward (a positive `rewardXlm`) appear
 * as earnings — referred wallets that have not traded yet have no earning.
 */
export function buildReferralEarningsRows(
	wallets: Array<ReferredWallet | null | undefined>
): ReferralEarningRow[] {
	return wallets
		.filter((wallet): wallet is ReferredWallet => Boolean(wallet))
		.map((wallet, index) => ({
			id: `${wallet.address}-${index}`,
			date: wallet.firstTradeAt || wallet.joinedAt,
			sourceWallet: wallet.address,
			tier: resolveReferralTier(wallet),
			amountXlm: toNonNegative(wallet.rewardXlm),
			claimed: Boolean(wallet.rewardClaimed),
		}))
		.filter(row => row.amountXlm > 0)
		.sort((left, right) => Date.parse(right.date) - Date.parse(left.date));
}

/**
 * Builds the pre-filled Telegram share URL for a referral link.
 *
 * See https://core.telegram.org/bots/features#inline-keyboards — `t.me/share`
 * accepts `url` (the link to share) and `text` (the accompanying caption).
 */
export function buildTelegramShareUrl(
	link: string,
	text: string = buildReferralShareText(link)
): string {
	return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
}

export interface ReferralTierRule {
	name: string;
	minReferrals: number;
}

export const DEFAULT_REFERRAL_TIERS: ReferralTierRule[] = [
	{ name: 'Bronze', minReferrals: 0 },
	{ name: 'Silver', minReferrals: 5 },
	{ name: 'Gold', minReferrals: 15 },
	{ name: 'Platinum', minReferrals: 30 },
];

export function calculateReferralTier(
	referralCount: number,
	rules: ReferralTierRule[] = DEFAULT_REFERRAL_TIERS
) {
	const sorted = [...rules].sort((a, b) => a.minReferrals - b.minReferrals);
	let current = sorted[0] ?? DEFAULT_REFERRAL_TIERS[0];
	let next: ReferralTierRule | undefined;

	for (const rule of sorted) {
		if (referralCount >= rule.minReferrals) {
			current = rule;
		} else {
			next = rule;
			break;
		}
	}

	return { current, next };
}

export function getReferralTierProgress(
	referralCount: number,
	rules: ReferralTierRule[] = DEFAULT_REFERRAL_TIERS
) {
	const { current, next } = calculateReferralTier(referralCount, rules);
	if (!next) return { percent: 100, currentMilestone: current.minReferrals, nextMilestone: null };

	const range = next.minReferrals - current.minReferrals;
	const progress = range === 0 ? 100 : ((referralCount - current.minReferrals) / range) * 100;
	return {
		percent: Math.min(100, Math.max(0, progress)),
		currentMilestone: current.minReferrals,
		nextMilestone: next.minReferrals,
	};
}

export function computeTotalReferralEarnings(
	trades: Array<{ rewardEarned?: number | null }>
) {
	return trades.reduce((total, trade) => total + (trade.rewardEarned ?? 0), 0);
}
