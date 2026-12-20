import { FEE_BOUNDS } from '@/constants/fees';
import { DEFAULT_AUCTION_MIN_INCREMENT } from '@/utils/auctionBid.utils';
import type { SpotlightBid } from '@/services/spotlightAuction.service';

/** Smallest bid the spotlight round will accept right now, in XLM (#1147). */
export function getMinimumSpotlightBid(
	highestBid: number | null | undefined,
	minIncrement: number | null | undefined
): number {
	const increment =
		minIncrement != null && minIncrement > 0
			? minIncrement
			: DEFAULT_AUCTION_MIN_INCREMENT;
	return highestBid != null ? highestBid + increment : increment;
}

/** Returns a blocking message for a bid amount, or null when it is valid (#1147). */
export function validateSpotlightBid(
	amount: number,
	minimumBid: number,
	slotId: string
): string | null {
	if (!slotId) return 'Choose a spotlight slot.';
	if (!Number.isFinite(amount) || amount <= 0) {
		return 'Enter a bid amount greater than zero.';
	}
	if (amount < minimumBid) {
		return `Your bid must be at least ${minimumBid.toFixed(2)} XLM.`;
	}
	return null;
}

/**
 * Current Dutch auction price, linearly interpolated from start to floor
 * across the auction duration. Clamps to the floor once the auction has ended.
 */
export function getDutchAuctionCurrentPrice(
	startPrice: number,
	floorPrice: number,
	startLedger: number,
	endLedger: number,
	currentLedger: number
): number {
	if (endLedger <= startLedger) return floorPrice;
	if (currentLedger <= startLedger) return startPrice;
	if (currentLedger >= endLedger) return floorPrice;
	const progress = (currentLedger - startLedger) / (endLedger - startLedger);
	return startPrice - (startPrice - floorPrice) * progress;
}

/** Total cost for a purchase including protocol fee and creator royalty. */
export function getDutchAuctionTotalCost(
	unitPrice: number,
	quantity: number,
	protocolFeeRate: number,
	royaltyRate: number
): { subtotal: number; protocolFee: number; royalty: number; total: number } {
	const subtotal = unitPrice * quantity;
	const protocolFee = subtotal * protocolFeeRate;
	const royalty = subtotal * royaltyRate;
	return { subtotal, protocolFee, royalty, total: subtotal + protocolFee + royalty };
}

/** Countdown text for a round end time, or null once the round has closed (#1147). */
export function formatSpotlightTimeRemaining(
	endsAt: string | null | undefined,
	now: number
): string | null {
	if (!endsAt) return null;
	const remainingMs = new Date(endsAt).getTime() - now;
	if (Number.isNaN(remainingMs) || remainingMs <= 0) return null;

	const totalSeconds = Math.floor(remainingMs / 1000);
	const days = Math.floor(totalSeconds / 86_400);
	const hours = Math.floor((totalSeconds % 86_400) / 3_600);
	const minutes = Math.floor((totalSeconds % 3_600) / 60);
	const seconds = totalSeconds % 60;

	if (days > 0) return `${days}d ${hours}h ${minutes}m`;
	if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
	return `${minutes}m ${seconds}s`;
}

export interface SpotlightFeeBreakdown {
	/** Bid amount in XLM. */
	amount: number;
	/** Protocol fee rate applied, in basis points. */
	feeBps: number;
	/** Protocol fee in XLM. */
	fee: number;
	/** Amount + fee, the most the wallet is charged in XLM. */
	total: number;
}

/**
 * Fee breakdown shown before submitting a spotlight bid (#1584). Uses the
 * round's reported fee when present, otherwise the protocol default; the
 * wallet still confirms the final charge at signing.
 */
export function computeSpotlightFeeBreakdown(
	amount: number,
	feeBps: number | null | undefined
): SpotlightFeeBreakdown {
	const rate =
		feeBps != null && Number.isFinite(feeBps) && feeBps >= 0
			? feeBps
			: FEE_BOUNDS.DEFAULT_FEE_BPS;
	const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
	const fee = (safeAmount * rate) / 10_000;
	return { amount: safeAmount, feeBps: rate, fee, total: safeAmount + fee };
}

/** The wallet's live (leading or outbid) spotlight bid, if any (#1584). */
export function findMyActiveSpotlightBid(
	bids: SpotlightBid[] | null | undefined
): SpotlightBid | null {
	const active = (bids ?? []).filter(
		bid => bid.status === 'leading' || bid.status === 'outbid'
	);
	if (!active.length) return null;
	return active.reduce((best, bid) => (bid.amount > best.amount ? bid : best));
}

/** True when the wallet has a live bid that another wallet has surpassed (#1584). */
export function isSpotlightBidOutbid(
	bids: SpotlightBid[] | null | undefined,
	highestBid: number | null | undefined
): boolean {
	const mine = findMyActiveSpotlightBid(bids);
	if (!mine) return false;
	if (mine.status === 'outbid') return true;
	return highestBid != null && highestBid > mine.amount;
}
