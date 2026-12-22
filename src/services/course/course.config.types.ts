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
 * Per-wallet trade cooldown for a creator key (#1653).
 *
 * Returned by GET /keys/:keyId/cooldown/:wallet. remaining_seconds is how
 * long the wallet must still wait before it may buy or sell this key again,
 * measured when the backend answered; 0 (or null) means no cooldown is in
 * force.
 */
export interface KeyWalletCooldownInfo {
	/** Key this cooldown belongs to, when the backend echoes it back. */
	key_id?: string;
	/** Wallet the cooldown was resolved for, when echoed back. */
	wallet?: string;
	/** Seconds left in the cooldown window at response time. */
	remaining_seconds?: number | null;
	/** The key's per-wallet cooldown policy in seconds, when reported. */
	cooldown_seconds?: number | null;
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

/**
 * Live trading configuration for a single creator key (#951).
 *
 * Returned by GET /keys/:keyId/config.
 * All prices are in stroops (1 XLM = 10,000,000 stroops).
 */
/**
 * Configured price floor for a creator key (#1152).
 *
 * Returned by GET /keys/:keyId/price-floor.
 * Prices can be reported in stroops (1 XLM = 10,000,000 stroops) or XLM.
 */
export interface KeyPriceFloor {
	/** Key this price floor applies to. */
	keyId?: string;
	/** Floor price in stroops (primary precision). */
	floorPriceStroops?: number | null;
	/** Floor price in XLM (optional alternative representation). */
	floorPriceXlm?: number | null;
	/** Generic floor price number if reported as XLM or stroops. */
	floorPrice?: number | null;
	/** Whether the price floor is currently enabled/active on this key. */
	isActive?: boolean;
	/** Timestamp when the price floor was last updated by an admin. */
	updatedAt?: string | null;
}

export interface KeyConfig {
	/** Key this config belongs to, when the backend echoes it back. */
	keyId?: string;
	/** Current price to buy one key, in stroops. */
	buyPriceStroops?: number | null;
	/** Current price to sell one key, in stroops. */
	sellPriceStroops?: number | null;
	/** Absolute spread (buy - sell) in stroops. */
	spreadStroops?: number | null;
	/** Spread expressed in basis points of the buy price. */
	spreadBps?: number | null;
	/** Maximum holding cap per wallet, when reported by the config endpoint. */
	holdingCap?: number | null;
	/** Alias for holdingCap. */
	maxHoldingCap?: number | null;
	/** Key-level circuit breaker price impact threshold in basis points. */
	circuitBreakerThresholdBps?: number | null;
	/** Key-level circuit breaker price impact threshold in percent. */
	circuitBreakerThresholdPercent?: number | null;
}

/**
 * Vesting schedule for a creator key's reserved creator allocation (#960).
 *
 * Amounts are expressed in XLM; dates are ISO timestamps.
 * The contract remains the source of truth for vested and claimable amounts.
 */
export interface KeyVestingSchedule {
	keyId?: string;
	/** Wallet the allocation is registered to. */
	beneficiary?: string | null;
	/** Total allocation subject to vesting, in XLM. */
	totalAllocationXlm?: number | null;
	/** Amount unlocked so far, in XLM. */
	vestedAmountXlm?: number | null;
	/** Amount already claimed, in XLM. */
	claimedAmountXlm?: number | null;
	/** Vested but unclaimed amount, in XLM. */
	claimableXlm?: number | null;
	/** ISO timestamp at which vesting starts. */
	startAt?: string | null;
	/** ISO timestamp after which tokens unlock. */
	cliffAt?: string | null;
	/** ISO timestamp at which the allocation is fully vested. */
	endAt?: string | null;
}

/** A single completed claim of vested creator tokens (#960). */
export interface KeyVestingClaim {
	/** Stable identifier for the claim record. */
	id: string;
	/** Amount claimed, in XLM. */
	amountXlm: number;
	/** ISO timestamp of the claim. */
	claimedAt: string;
	/** Transaction hash of the claim transaction. */
	transactionHash: string;
}

/**
 * External oracle price for a creator key (#967).
 *
 * priceStroops is the oracle's view of the key's value, surfaced next to
 * the bonding-curve spot price.
 */
export interface KeyOraclePrice {
	keyId?: string;
	/** Oracle price in stroops (1 XLM = 10,000,000 stroops). */
	priceStroops?: number | null;
	/** ISO timestamp the oracle last published this price. */
	updatedAt?: string | null;
	/** Feed identifier shown in the source tooltip. */
	source?: string | null;
	/**
	 * Maximum age in seconds before the feed is considered stale.
	 * Falls back to the default staleness window when absent.
	 */
	maxAgeSeconds?: number | null;
}

export type PerformanceBondState =
	| 'active'
	| 'slashed'
	| 'released'
	| 'staked'
	| 'forfeited';

export interface PerformanceBondSlashEvent {
	/** Slashed amount in XLM. */
	amountXlm?: number | null;
	/** Slashed amount in stroops. */
	amountStroops?: number | null;
	/** Backward-compatible API amount, expressed in XLM. */
	amount?: number | string | null;
	reason: string;
	/** ISO timestamp or ledger sequence at which the slash occurred. */
	ledgerTimestamp: string | number;
}

/**
 * Creator performance bond status (#975).
 *
 * Surfaces the bonded amount, current state, target milestone, and
 * state-specific details such as release timestamp or forfeiture reason.
 */
export interface PerformanceBond {
	keyId?: string;
	/** Bonded amount in XLM. */
	amountXlm?: number | null;
	/** Bonded amount in stroops. */
	amountStroops?: number | null;
	/** Current state of the bond. */
	state: PerformanceBondState | string;
	/** Status alias used by the creator dashboard performance-bond API. */
	status?: PerformanceBondState | string;
	/** Scheduled bond release date. */
	releaseDate?: string | null;
	/** Maturity milestone required for bond release. */
	milestone?: string | null;
	targetMilestone?: string | null;
	/** ISO timestamp when the bond was released. */
	releasedAt?: string | null;
	/** Reason for forfeiture. */
	forfeitureReason?: string | null;
	reason?: string | null;
	/** Slash history, in any order supplied by the API. */
	slashEvents?: PerformanceBondSlashEvent[] | null;
}

/** Stake-weighted community flagging (#1386). */
export type KeyFlagReasonCode =
	| 'spam'
	| 'fraud'
	| 'impersonation'
	| 'abuse'
	| 'other';

export type KeyFlagResolutionStatus = 'returned' | 'forfeited';

/** Outcome of the review triggered by a flag. */
export interface KeyFlagResolution {
	/** Whether the flagger's stake was returned or forfeited. */
	status: KeyFlagResolutionStatus;
	/** ISO timestamp the review resolved this flag. */
	resolvedAt: string;
	/** Optional reviewer note explaining the outcome. */
	note?: string | null;
}

/** A single wallet's flag against a key. */
export interface KeyFlag {
	id?: string;
	keyId?: string;
	walletAddress: string;
	reasonCode: KeyFlagReasonCode | string;
	/** Stake locked by this flag, in stroops. */
	stakeStroops: number;
	createdAt: string;
	resolution?: KeyFlagResolution | null;
}

/** Aggregate flag state for a key, including the auto-freeze threshold. */
export interface KeyFlagsStatus {
	keyId?: string;
	flagCount: number;
	/** Number of flags that auto-freezes trading. */
	threshold: number;
	autoFrozen: boolean;
	/** Review lifecycle once frozen: 'pending' | 'in_review' | 'resolved'. */
	reviewStatus?: 'pending' | 'in_review' | 'resolved' | string | null;
	frozenAt?: string | null;
	/** Stake required to submit a new flag, in stroops. */
	requiredStakeStroops?: number | null;
	/** The authenticated wallet's flag, when it already flagged this key. */
	userFlag?: KeyFlag | null;
}

/** Receipt returned after a flag locks its stake on-chain. */
export interface KeyFlagReceipt {
	txHash: string;
	keyId: string;
	walletAddress: string;
	reasonCode: KeyFlagReasonCode | string;
	stakeStroops: number;
	createdAt: string;
}

/** Circuit breaker state for a key (#1645). */
export type KeyCircuitBreakerState = 'active' | 'triggered';

/**
 * Circuit breaker status for a key (#1645).
 * GET /keys/:keyId/circuit-breaker/status
 */
export interface KeyCircuitBreakerStatus {
	status: KeyCircuitBreakerState;
	/** ISO timestamp when the breaker tripped; null while active. */
	triggeredAt?: string | null;
	/** Observed price velocity (percent) that tripped the breaker. */
	velocityPct?: number | null;
	/** Configured velocity threshold (percent). */
	thresholdPct?: number | null;
	/** Exact message an authorised wallet must sign to reset the breaker. */
	resetMessage?: string | null;
	/** Wallets holding the admin role on this key, when the API reports them. */
	adminWallets?: string[] | null;
}

export interface ResetKeyCircuitBreakerInput {
	signature: string;
	signer: string;
	message: string;
}

