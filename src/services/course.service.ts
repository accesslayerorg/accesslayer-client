// Domain-split course/key API. Existing imports keep working through this barrel.
export * from './course/course.catalog.types';
export * from './course/course.config.types';
export * from './course/course.market.types';
import { BaseApiService } from './api.service';
import { courseCatalogMethods } from './course/course.catalog.methods';
import { courseConfigMethods } from './course/course.config.methods';
import { courseMarketMethods } from './course/course.market.methods';
import { BaseApiService } from './api.service';
import type { CreatorSocialLinks } from '@/types/creatorProfile';
import type { KeySplitEvent } from '@/types/keySplit';
import type { KeySubscriptionTier } from '@/types/keyTierSubscription';
import type { AuctionBidEntry } from './course/course.market.types';
import type { PerformanceBond, WhitelistEntry as CourseWhitelistEntry } from './course/course.config.types';

export interface Course {
	id: string;
	title: string;
	description: string;
	price: number;
	/** On-chain key price in stroops (preferred over legacy `price`). */
	priceStroops?: number;
	/** ISO timestamp for the next scheduled drop, when applicable. */
	nextDropAt?: string;
	creatorShareSupply?: number;
	/** Configured max supply cap for this key; null or undefined for uncapped keys. */
	maxSupply?: number | null;
	/** Base price of the key's bonding curve in stroops. */
	curveBasePriceStroops?: number | null;
	/** Per-key bonding curve growth factor. */
	curveGrowthFactor?: number | null;
	instructorId: string;
	thumbnail?: string;
	category: string;
	level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
	socialHandle?: string;
	/** Optional creator-published social links (#1054). */
	socialLinks?: CreatorSocialLinks | null;
	/** Custom creator brand accent color (#1488). */
	accentColor?: string | null;
	isVerified?: boolean;
	volume24h?: number;
	/** Cumulative all-time traded volume in stroops, when the API reports it. */
	totalVolume?: number | null;
	change24h?: number;
	/** 24-hour price change as a percentage, when the API reports it. */
	priceChange24h?: number;
	/** Percentage of supply held by the top 10 holders, when reported. */
	top10HolderShare?: number;
	/** Creator royalty rate in basis points, when configured. */
	royaltyBps?: number;
	joinedAt?: string;
	/** ISO timestamp for when the creator key was created. */
	createdAt?: string;
	/** Whether this creator is pinned in the marketplace list. */
	isPinned?: boolean;
	creatorFeeBps?: number;
	protocolFeeBps?: number;
	/** Subscription tiers configured for this key, when present in the key response. */
	subscriptionTiers?: KeySubscriptionTier[];
	/** Max keys that can be bought in a single transaction; null means no limit. */
	maxBuyQuantity?: number | null;
	/** Maximum holding cap per wallet configured by creator (#1015). */
	holdingCap?: number | null;
	maxHoldingCap?: number | null;
	/** Last up to 7 price history points in stroops, oldest to newest. */
	priceHistory?: number[];
	holderCount?: number;
	holdersCount?: number;
	holders?: number;
	/** XLM currently held in the staking reward pool for this key. */
	stakingPoolBalance?: number;
	/** Number of keys staked across all holders. */
	totalStaked?: number;
	/** Protocol fees that flowed into the staking pool over the last month. */
	recentFeeInflow?: number;
	/** Editable creator metadata (falls back to title/description/thumbnail). */
	name?: string;
	bio?: string;
	avatarUri?: string;
	/** Fixed auction price in XLM, when an auction has been configured. */
	auctionPrice?: number;
	/** Number of keys allocated to the auction. */
	auctionSupply?: number;
	/** Keys sold through the auction so far. */
	auctionSold?: number;
	/**
	 * ISO timestamp for when the pre-launch bidding window closes and the
	 * key goes live on the bonding curve (#924).
	 */
	auctionEndsAt?: string;
	/**
	 * Minimum amount (XLM) a new bid must exceed the current highest bid by.
	 * Defaults to a 5% increment when absent.
	 */
	auctionMinIncrement?: number;
	/** Current highest bid in XLM. */
	auctionHighestBid?: number;
	/** Pre-launch auction bid history, newest first (#924). */
	auctionBids?: AuctionBidEntry[];
	/** Final clearing price for settled auction in XLM (#1164). */
	auctionClearingPrice?: number;
	/** Number of keys allocated in the auction settlement (#1164). */
	auctionAllocation?: number;
	/** Whether the auction has been settled on-chain (#1164). */
	auctionSettled?: boolean;
	/** First ledger where commit/reveal launch participation is available. */
	launchStartLedger?: number;
	/** Ledger where the commit phase ends and reveal begins. */
	launchCommitEndLedger?: number;
	/** Ledger where the reveal phase ends and results are settled. */
	launchRevealEndLedger?: number;
	/** Whether launch orders have been settled. */
	launchSettled?: boolean;
	/** Fill amount reported for the connected wallet after settlement. */
	launchFillAmount?: number;
	/** Refund amount reported for the connected wallet after settlement. */
	launchRefundAmount?: number;
	/** Clearing price reported after settlement. */
	launchClearingPrice?: number;
	/**
	 * Early-sell penalty in basis points (0–2000 = 0%–20%).
	 * Applied to sells within the first 7 days after key creation.
	 */
	launchPenaltyBps?: number;
	/**
	 * Per-wallet delay between consecutive buys, expressed in Stellar ledgers.
	 */
	buyCooldownLedgers?: number;
	/**
	 * Proposal quorum threshold in basis points (100–5000 = 1%–50%).
	 */
	quorumBps?: number;
	/** Ledger sequence at which this key was created. */
	createdAtLedger?: number;
	/** Network ledger sequence as of this response. */
	currentLedger?: number;
	/** Optional co-creator wallet configured for this creator key. */
	coCreatorAddress?: string;
	/** Co-creator revenue share in basis points. */
	coCreatorSplitBps?: number;
	/** Lifetime payout to the co-creator, expressed in stroops. */
	totalPaidToCoCreator?: number;
	/** Lifetime payout to the primary creator, expressed in stroops. */
	totalPaidToCreator?: number;
	/**
	 * Fallback, creator-wide buy-cooldown expiry used when no per-user
	 * nextBuyAllowedAt is present on the caller's held position.
	 */
	nextBuyAllowedAt?: number | string | null;
	/**
	 * Cooldown policy for this key in seconds. Drives tooltip copy on
	 * disabled trade buttons.
	 */
	tradeCooldownSeconds?: number | null;
	/**
	 * Cooldown policy expressed in Stellar ledgers (~5 seconds per ledger).
	 * Preferred over tradeCooldownSeconds when both are present.
	 */
	tradeCooldownLedgers?: number | null;
	/**
	 * Whether this key has been marked deprecated.
	 * Deprecated keys can no longer be bought or sold.
	 */
	deprecated?: boolean;
	/** Optional human-readable reason surfaced in the deprecation notice. */
	deprecationReason?: string | null;
	/**
	 * Whether an admin has paused trading for this specific key (#777).
	 * While true, buying and selling must be disabled in the UI.
	 */
	tradingPaused?: boolean;
	/**
	 * Whether an admin has frozen trading for this specific key (#1121).
	 * While true, buying and selling must be disabled in the UI and a
	 * freeze status banner must be shown with the reason and expiry.
	 */
	isFrozen?: boolean;
	/** Human-readable reason for the freeze, surfaced in the banner. */
	freezeReason?: string | null;
	/**
	 * ISO timestamp when the freeze expires; `null`/absent means the freeze
	 * is indefinite. The banner auto-dismisses and trading re-enables once
	 * this moment passes.
	 */
	freezeExpiresAt?: string | null;
	/** Performance bond status for creator key protection (#975). */
	performanceBond?: PerformanceBond | null;
	/** Key-level circuit breaker price impact threshold in basis points. */
	circuitBreakerThresholdBps?: number | null;
	/** Key-level circuit breaker price impact threshold in percent. */
	circuitBreakerThresholdPercent?: number | null;
	/** Whether the early-access whitelist gate is enabled (#1031). */
	isWhitelistEnabled?: boolean;
	/** Backward-compatible alias for isWhitelistEnabled. */
	whitelistEnabled?: boolean;
	/** Approved wallet addresses on the early-access whitelist (#1031). */
	whitelist?: CourseWhitelistEntry[];
	/** Whether transfers are restricted to allowlist wallets. */
	allowlist_enabled?: boolean;
	/** Number of wallets on transfer allowlist. */
	allowlist_size?: number;
	/** Minimum transfer lock duration in seconds. */
	transfer_lock_seconds?: number;
	/** Migration details shown when a deprecated key has a successor. */
	deprecation?: KeyDeprecation | null;
	/**
	 * Whether this key has entered its retirement notice period (#1246).
	 * Distinct from `deprecated`: retirement is a terminal state with a
	 * guaranteed creator buyback at `retirementBuybackPriceStroops`, with a
	 * notice window ending at `retirementNoticeExpiresAt`. A key can be
	 * deprecated without being retired (e.g. superseded but still tradeable
	 * on the secondary market) or retired without ever having been flagged
	 * deprecated first.
	 */
	isRetiring?: boolean;
	/** Guaranteed per-key buyback price in stroops during the retirement notice window. */
	retirementBuybackPriceStroops?: number | null;
	/** ISO timestamp when the retirement notice period began. */
	retirementNoticeStartedAt?: string | null;
	/**
	 * ISO timestamp when the retirement notice window closes; null/absent
	 * means no fixed deadline has been set yet. The exit-notice banner's
	 * countdown and auto-dismiss both key off this value, the same way
	 * `freezeExpiresAt` drives the freeze banner above.
	 */
	retirementNoticeExpiresAt?: string | null;
	/** ISO timestamp set after `execute_retirement` has completed. */
	retirementExecutedAt?: string | null;
	/** Transaction hash produced by `execute_retirement`, when available. */
	retirementTransactionHash?: string | null;

	/** Whether purchases are restricted to the early-access whitelist. */
	earlyAccessEnabled?: boolean;
	/** Wallet addresses allowed to buy while early access is active. */
	earlyAccessWhitelist?: string[];
	/** ISO timestamp for when public purchases begin. */
	publicLaunchDate?: string | null;
	/** Recent key split event executed on this key (#1151). */
	recentSplit?: KeySplitEvent | null;
	/** Alias for recentSplit (#1151). */
	splitExecuted?: KeySplitEvent | null;
}

export interface KeyDeprecation {
	/** ISO 8601 date the key was (or will be) deprecated. */
	deprecatedAt: string;
	/** Human-readable reason for deprecation. */
	reason: string;
	/** Successor creator ID, when one has been designated. */
	successorId?: string;
	/** Display name of the successor key. */
	successorName?: string;
}

export interface WhitelistEntry {
	walletAddress: string;
	addedAt: string;
}

export interface CurveMilestone {
	supplyThreshold: number;
	exponent: number;
	simulatedPrice: number;
	exponentChange?: string;
}

export interface GraduatedCurveConfig {
	keyId?: string;
	hasGraduatedCurve?: boolean;
	defaultExponent?: number;
	milestones?: CurveMilestone[];
}

/**
 * Trade cooldown status for a creator key (#998).
 *
 * Returned by GET /keys/:keyId/trade-cooldown.
 * nextBuyAllowedAt is the absolute timestamp after which the authenticated
 * wallet may trade the key again. It is null when no cooldown is in effect.
 */
export interface TradeCooldownInfo {
	/** Key this cooldown status belongs to, when the backend echoes it back. */
	keyId?: string;
	/**
	 * Absolute timestamp (seconds epoch, milliseconds epoch, or ISO string)
	 * after which trading is allowed again.
	 */
	nextBuyAllowedAt?: number | string | null;
	/** Cooldown policy length in seconds, when reported explicitly. */
	cooldownDurationSeconds?: number | null;
	/** Cooldown policy length in Stellar ledgers (~5 seconds per ledger). */
	cooldownDurationLedgers?: number | null;
}

/**
 * Wallet-scoped lock-up status for a creator key (#1163).
 *
 * Returned by GET /keys/:keyId/lockup/:wallet. While a lock-up is in
 * effect the holder cannot sell; unlockAt is the absolute timestamp at
 * which selling becomes possible again.
 */
export interface KeyLockupInfo {
	/** Key this lock-up status belongs to, when the backend echoes it back. */
	keyId?: string;
	/** Wallet the lock-up status was resolved for. */
	wallet?: string;
	/**
	 * Absolute unlock timestamp (seconds epoch, milliseconds epoch, or ISO
	 * string) after which selling is allowed again.
	 */
	unlockAt?: number | string | null;
	/** Whether the backend currently considers the position locked. */
	isLocked?: boolean;
	/** Lock-up window length in seconds, when reported explicitly. */
	lockupDurationSeconds?: number | null;
}

export class CourseService extends BaseApiService {
	PROFILE_CACHE_TTL = 30000;

}

Object.assign(
	CourseService.prototype,
	courseCatalogMethods,
	courseConfigMethods,
	courseMarketMethods
);

export const courseService = new CourseService() as CourseService &
	typeof courseCatalogMethods &
	typeof courseConfigMethods &
	typeof courseMarketMethods;
