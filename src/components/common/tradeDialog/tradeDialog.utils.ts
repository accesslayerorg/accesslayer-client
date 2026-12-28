import { BUY_QUANTITY_BOUNDS } from '@/constants/fees';
import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import { clampBuyQuantity } from '@/utils/buyQuantity';
import { formatNumber } from '@/utils/numberFormat.utils';
import type { ContractDynamicFeeRate } from '@/utils/dynamicFeeRate.utils';
import type { TradeSide } from './tradeDialog.types';

/**
 * Pure trade dialog logic (#1610). Everything here was previously inline in
 * TradeDialog.tsx; behaviour and copy are unchanged.
 */

export const PRICE_FLOOR_BLOCKED_MESSAGE =
	'PriceFloorActive: Selling is disabled while current price is at or below the floor price.';

/**
 * Merges contract-returned dynamic fee rates over the dialog's configured
 * defaults, keeping defaults wherever the contract omits a field (#994).
 */
export function mergeFeeRates(
	base: ContractDynamicFeeRate,
	incoming: ContractDynamicFeeRate
): ContractDynamicFeeRate {
	return {
		baseFeeBps: incoming.baseFeeBps ?? base.baseFeeBps,
		volumeTierDiscountBps:
			incoming.volumeTierDiscountBps ?? base.volumeTierDiscountBps,
		protocolFeeBps: incoming.protocolFeeBps ?? base.protocolFeeBps,
		creatorRoyaltyBps: incoming.creatorRoyaltyBps ?? base.creatorRoyaltyBps,
	};
}

/**
 * Registry entry (#1559) for the contract flow behind each trade side. While
 * it is simulated, confirming stays disabled outside demo mode.
 */
export const TRADE_SIDE_DEMO_FEATURE: Record<TradeSide, string> = {
	buy: 'key-trading',
	sell: 'key-trading',
	stake: 'key-staking',
	transfer: 'key-transfers',
};

/** Sides that sign a nonce-bound trade payload. */
export function isNonceTradeSide(
	side: TradeSide
): side is Exclude<TradeSide, 'stake'> {
	return side === 'buy' || side === 'sell' || side === 'transfer';
}

export function getTradeTitle(side: TradeSide): string {
	return side === 'buy'
		? 'Buy keys'
		: side === 'sell'
			? 'Sell keys'
			: side === 'stake'
				? 'Stake keys'
				: 'Transfer keys';
}

export function getTradeDescription(
	side: TradeSide,
	displayCreatorName: string
): string {
	return side === 'buy'
		? `Purchase creator keys for ${displayCreatorName}.`
		: side === 'sell'
			? `Sell creator keys for ${displayCreatorName}.`
			: side === 'stake'
				? `Stake creator keys for ${displayCreatorName}.`
				: `Transfer creator keys for ${displayCreatorName}.`;
}

export interface ConfirmLabelInput {
	side: TradeSide;
	isCircuitBreakerBreached: boolean;
	atCap: boolean;
	capExceeded?: boolean;
	hasExplicitHoldingCap?: boolean;
	frozen: boolean;
	isPaused: boolean;
	isFloorActive: boolean;
}

export function getConfirmLabel({
	side,
	isCircuitBreakerBreached,
	atCap,
	capExceeded = false,
	hasExplicitHoldingCap = false,
	frozen,
	isPaused,
	isFloorActive,
}: ConfirmLabelInput): string {
	if (side === 'buy') {
		return isCircuitBreakerBreached
			? 'Circuit Breaker Tripped'
			: atCap
				? hasExplicitHoldingCap
					? 'Holding Cap Reached'
					: 'Cap reached'
				: capExceeded
					? 'Holding Cap Exceeded'
					: frozen
						? 'Key frozen'
						: isPaused
							? 'Contract paused'
							: 'Confirm buy';
	}
	return frozen
		? 'Key frozen'
		: isPaused
			? 'Contract paused'
			: side === 'sell' && isFloorActive
				? 'Price Floor Active'
				: side === 'sell'
					? 'Confirm sell'
					: side === 'stake'
						? 'Confirm stake'
						: 'Confirm transfer';
}

/** Parses the amount input; empty input is NaN. */
export function parseTradeAmount(amountText: string): number {
	const normalized = amountText.trim();
	if (!normalized) return NaN;
	return Number(normalized);
}

export interface TradeAmountValidationInput {
	amountText: string;
	parsedAmount: number;
	side: TradeSide;
	availableHoldings: number;
	atCap: boolean;
	maxBuyable: number | null;
	maxBuyQuantity: number | null;
	availableSupply: number | null;
	isPaused: boolean;
	keyFreeze: KeyFreezeStatus | null;
	isFloorActive: boolean;
}

/** Returns the first validation error for the amount, or null when valid. */
export function validateTradeAmount({
	amountText,
	parsedAmount,
	side,
	availableHoldings,
	atCap,
	maxBuyable,
	maxBuyQuantity,
	availableSupply,
	isPaused,
	keyFreeze,
	isFloorActive,
}: TradeAmountValidationInput): string | null {
	const normalized = amountText.trim();
	if (!normalized) return 'Please enter an amount.';
	if (
		side === 'buy' &&
		(!Number.isFinite(parsedAmount) || parsedAmount < 1)
	) {
		return 'Minimum quantity is 1';
	}
	if (!Number.isFinite(parsedAmount)) return 'Amount must be a valid number.';
	if (parsedAmount <= 0) return 'Amount must be greater than zero.';
	if (keyFreeze)
		return `${keyFreeze.reason} Trading resumes when the freeze lifts.`;
	if (side === 'sell' && isFloorActive) return PRICE_FLOOR_BLOCKED_MESSAGE;
	if (isPaused)
		return 'Trading is currently suspended because the contract is paused.';
	if (side === 'buy' && atCap)
		return 'You have reached the maximum holding cap for this creator.';
	if (side === 'buy' && maxBuyable !== null && parsedAmount > maxBuyable)
		return `You can only buy up to ${formatNumber(maxBuyable)} more key${maxBuyable !== 1 ? 's' : ''} (holding cap).`;
	if (
		side === 'buy' &&
		maxBuyQuantity != null &&
		parsedAmount > maxBuyQuantity
	)
		return `Maximum ${formatNumber(maxBuyQuantity)} keys per transaction for this key`;
	if (
		side === 'buy' &&
		availableSupply != null &&
		parsedAmount > availableSupply
	)
		return 'Exceeds available supply';
	if (
		(side === 'sell' || side === 'stake' || side === 'transfer') &&
		parsedAmount > availableHoldings
	)
		return `You can't ${side} more than your holdings (${formatNumber(availableHoldings)} keys).`;
	return null;
}

const AMOUNT_PRESETS: Record<string, number> = {
	'1': 1,
	'2': 2,
	'3': 3,
	'4': 5,
	'5': 10,
};

/**
 * Maps an amount keyboard shortcut to the new amount text, or null when the
 * key is not a shortcut. Presets 1–5 → 1, 2, 3, 5, 10; Shift+1 → 10;
 * + / Shift+= → +1; - → −1 (never below 1).
 */
export function resolveAmountShortcut(
	key: string,
	shiftKey: boolean,
	amountText: string
): string | null {
	if (!shiftKey && AMOUNT_PRESETS[key] !== undefined) {
		return clampBuyQuantity(AMOUNT_PRESETS[key].toString()).value.toString();
	}
	if (key === '!' && shiftKey) {
		return clampBuyQuantity('10').value.toString();
	}
	if (key === '+' || (key === '=' && shiftKey)) {
		const next = Math.max(1, (Number(amountText) || 0) + 1);
		return clampBuyQuantity(next.toString()).value.toString();
	}
	if (key === '-') {
		const next = Math.max(1, (Number(amountText) || 0) - 1);
		return clampBuyQuantity(next.toString()).value.toString();
	}
	return null;
}

export interface BuyBlurAdjustment {
	/** New amount text when the value was adjusted, else null. */
	value: string | null;
	/** Note shown under the input, or null. */
	note: string | null;
}

/** Clamps a buy quantity on blur and explains any adjustment. */
export function resolveBuyBlurAdjustment(
	amountText: string,
	maxBuyable: number | null
): BuyBlurAdjustment {
	const normalized = amountText.trim();
	if (!normalized || !Number.isFinite(Number(normalized))) {
		return { value: null, note: null };
	}
	const maxClamp =
		maxBuyable !== null
			? Math.min(BUY_QUANTITY_BOUNDS.MAX_QTY, maxBuyable)
			: BUY_QUANTITY_BOUNDS.MAX_QTY;
	const res = clampBuyQuantity(
		amountText.trim(),
		BUY_QUANTITY_BOUNDS.MIN_QTY,
		maxClamp
	);
	if (!res.adjusted) return { value: null, note: null };
	const note =
		res.reason === 'below_min'
			? `Quantity adjusted to the minimum of ${res.value}.`
			: res.reason === 'above_max'
				? `Quantity adjusted to the maximum of ${res.value}.`
				: `Quantity rounded to ${res.value}.`;
	return { value: res.value.toString(), note };
}

/** Whether the price floor blocks selling (#1152). */
export function resolveFloorActive(
	priceFloorActive: boolean | undefined,
	keyPriceStroops: number | null | undefined,
	priceFloorStroops: number | null
): boolean {
	return (
		priceFloorActive ??
		(keyPriceStroops != null &&
		priceFloorStroops != null &&
		priceFloorStroops > 0
			? keyPriceStroops <= priceFloorStroops
			: false)
	);
}

export interface UnavailableReasonInput {
	simulatedBlockedReason: string | null;
	keyFreeze: KeyFreezeStatus | null;
	globalPaused: boolean;
	side: TradeSide;
	isFloorActive: boolean;
}

/** Tooltip shown on the disabled confirm button. */
export function getUnavailableReason({
	simulatedBlockedReason,
	keyFreeze,
	globalPaused,
	side,
	isFloorActive,
}: UnavailableReasonInput): string {
	return (
		simulatedBlockedReason ??
		(keyFreeze
			? keyFreeze.reason
			: globalPaused
				? 'Platform Paused'
				: side === 'sell' && isFloorActive
					? PRICE_FLOOR_BLOCKED_MESSAGE
					: 'Trading is currently paused')
	);
}
