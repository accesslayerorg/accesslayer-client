/**
 * Pure trade dialog logic (#1610). Copy is resolved through i18next so the
 * dialog follows the language switcher.
 */
import type { TFunction } from 'i18next';
import { BUY_QUANTITY_BOUNDS } from '@/constants/fees';
import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import i18n from '@/lib/i18n';
import { clampBuyQuantity } from '@/utils/buyQuantity';
import { formatNumber } from '@/utils/numberFormat.utils';
import type { ContractDynamicFeeRate } from '@/utils/dynamicFeeRate.utils';
import type { TradeSide } from './tradeDialog.types';

/** Translator shape shared by `useTranslation().t` and the shared i18n instance. */
export type TradeTranslator = TFunction;

/** Fallback for non-React callers; React callers pass the reactive hook value. */
const fallbackTranslator = ((key: string, options?: Record<string, unknown>) =>
	i18n.t(key, options as never)) as unknown as TradeTranslator;

function translatorFor(t?: TradeTranslator): TradeTranslator {
	return t ?? fallbackTranslator;
}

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

export function getTradeTitle(side: TradeSide, t?: TradeTranslator): string {
	return translatorFor(t)(`swap.title.${side}`);
}

export function getTradeDescription(
	side: TradeSide,
	displayCreatorName: string,
	t?: TradeTranslator
): string {
	return translatorFor(t)(`swap.description.${side}`, {
		creator: displayCreatorName,
	});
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
	t?: TradeTranslator;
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
	t,
}: ConfirmLabelInput): string {
	const translate = translatorFor(t);

	if (side === 'buy') {
		if (isCircuitBreakerBreached)
			return translate('swap.confirm.circuitBreaker');
		if (atCap) {
			return translate(
				hasExplicitHoldingCap
					? 'swap.confirm.capLimitReached'
					: 'swap.confirm.capReached'
			);
		}
		if (capExceeded) return translate('swap.confirm.capExceeded');
		if (frozen) return translate('swap.confirm.frozen');
		if (isPaused) return translate('swap.confirm.paused');
		return translate('swap.confirm.buy');
	}

	if (frozen) return translate('swap.confirm.frozen');
	if (isPaused) return translate('swap.confirm.paused');
	if (side === 'sell' && isFloorActive)
		return translate('swap.confirm.priceFloor');
	return translate(`swap.confirm.${side}`);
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
	t?: TradeTranslator;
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
	t,
}: TradeAmountValidationInput): string | null {
	const translate = translatorFor(t);
	const normalized = amountText.trim();
	if (!normalized) return translate('swap.validation.enterAmount');
	if (side === 'buy' && (!Number.isFinite(parsedAmount) || parsedAmount < 1)) {
		return translate('swap.validation.minQuantity');
	}
	if (!Number.isFinite(parsedAmount))
		return translate('swap.validation.invalidNumber');
	if (parsedAmount <= 0) return translate('swap.validation.positive');
	if (keyFreeze)
		return translate('swap.validation.frozen', { reason: keyFreeze.reason });
	if (side === 'sell' && isFloorActive)
		return translate('swap.validation.priceFloorActive');
	if (isPaused) return translate('swap.validation.paused');
	if (side === 'buy' && atCap) return translate('swap.validation.capReached');
	if (side === 'buy' && maxBuyable !== null && parsedAmount > maxBuyable) {
		return translate('swap.validation.maxBuyable', {
			max: formatNumber(maxBuyable),
			count: maxBuyable,
		});
	}
	if (
		side === 'buy' &&
		maxBuyQuantity != null &&
		parsedAmount > maxBuyQuantity
	) {
		return translate('swap.validation.maxPerTransaction', {
			max: formatNumber(maxBuyQuantity),
		});
	}
	if (
		side === 'buy' &&
		availableSupply != null &&
		parsedAmount > availableSupply
	)
		return translate('swap.validation.exceedsSupply');
	if (
		(side === 'sell' || side === 'stake' || side === 'transfer') &&
		parsedAmount > availableHoldings
	) {
		return translate(`swap.validation.${side}More`, {
			holdings: formatNumber(availableHoldings),
		});
	}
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
	maxBuyable: number | null,
	t?: TradeTranslator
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
	const noteKey =
		res.reason === 'below_min'
			? 'swap.adjust.min'
			: res.reason === 'above_max'
				? 'swap.adjust.max'
				: 'swap.adjust.rounded';
	return {
		value: res.value.toString(),
		note: translatorFor(t)(noteKey, { value: res.value }),
	};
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
	t?: TradeTranslator;
}

/** Tooltip shown on the disabled confirm button. */
export function getUnavailableReason({
	simulatedBlockedReason,
	keyFreeze,
	globalPaused,
	side,
	isFloorActive,
	t,
}: UnavailableReasonInput): string {
	const translate = translatorFor(t);
	if (simulatedBlockedReason) return simulatedBlockedReason;
	if (keyFreeze) return keyFreeze.reason;
	if (globalPaused) return translate('swap.unavailable.platformPaused');
	if (side === 'sell' && isFloorActive)
		return translate('swap.unavailable.priceFloor');
	return translate('swap.unavailable.paused');
}
