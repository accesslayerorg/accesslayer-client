import type { Course } from './course.catalog.types';

export type CourseSortOption =
	'volume_desc' | 'price_asc' | 'price_desc' | 'newest';

export interface GetCoursesParams {
	page?: number;
	limit?: number;
	category?: string;
	search?: string;
	min_price?: number;
	max_price?: number;
	sort?: CourseSortOption;
}

export type PriceHistoryInterval = '1h' | '4h' | '24h' | '7d';

export interface PriceHistoryPoint {
	timestamp: string;
	price: number;
}

/** Raw envelope shape for a paginated /courses response. */
export interface CoursesPageEnvelope {
	items?: Course[];
	data?: Course[];
	has_more?: boolean;
	hasMore?: boolean;
}

export interface CoursesPage {
	items: Course[];
	/** The page number that was requested (used as this page's cursor). */
	page: number;
	/** Whether another page is available after this one. */
	hasMore: boolean;
}

/** Single holder entry from the key holders endpoint. */
export interface KeyHolderEntry {
	id: string;
	displayName: string;
	walletAddress: string;
	/** Total keys held by this holder, including any that are staked. */
	keyCount: number;
	/**
	 * How many of keyCount are currently locked in the staking contract.
	 * Missing values should be treated as 0.
	 */
	stakedQuantity?: number;
}

/** Cursor-paginated response envelope for the key holders endpoint. */
export interface KeyHoldersPage {
	holders: KeyHolderEntry[];
	nextCursor: string | null;
}

export interface KeyTwap {
	/** 24-hour time-weighted average price in stroops. */
	priceStroops: number | null;
	window?: string;
}

export interface KeyBuybackInfo {
	keyId: string;
	deprecated: boolean;
	buybackPriceStroops: number;
	expiryDate: string;
	terms?: string;
	isActive?: boolean;
}

/**
 * Aggregated on-chain stats for a creator key (#952).
 * Price and volume values are expressed in stroops.
 */
export interface KeyStats {
	/** Current circulating key supply. */
	supply: number | null;
	/** Number of unique wallets holding at least one key. */
	holderCount: number | null;
	/** Trading volume over the last 24 hours, in stroops. */
	volume24h: number | null;
	/** Cumulative all-time trading volume, in stroops. */
	totalVolume: number | null;
	/** 1-hour time-weighted average price, in stroops. */
	twap1h: number | null;
	/** 24-hour time-weighted average price, in stroops. */
	twap24h: number | null;
}

/** Single bid placed during a key's pre-launch auction window (#924). */
/** Per-swap buy/sell size caps for a key (#1160). `null` means no limit. */
export interface KeyTradeLimits {
	maxBuy: number | null;
	maxSell: number | null;
}

export interface AuctionBidEntry {
	/** Unique bid id from the contract. */
	id: string;
	/** Wallet that placed the bid. */
	bidderAddress: string;
	/** Optional display name for the bidder. */
	bidderName?: string;
	/** Bid amount in XLM. */
	amount: number;
	/** ISO timestamp when the bid was placed. */
	placedAt: string;
}

/**
 * Unique trader count for a creator key (#1020).
 * Counts distinct wallets that have bought or sold the key at least once.
 */
export interface KeyUniqueTraders {
	/** Current all-time unique trader count. */
	uniqueTraders: number | null;
	/** Unique trader count as of 24 hours ago. */
	uniqueTraders24hAgo: number | null;
}

