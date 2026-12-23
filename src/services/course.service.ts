// Domain-split course/key API. Existing imports keep working through this barrel.
export * from './course/course.catalog.types';
export * from './course/course.config.types';
export * from './course/course.market.types';
import { courseCatalogMethods } from './course/course.catalog.methods';
import { courseConfigMethods } from './course/course.config.methods';
import { courseMarketMethods } from './course/course.market.methods';
import { BaseApiService } from './api.service';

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
