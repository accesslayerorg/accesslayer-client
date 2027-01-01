import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUY_QUANTITY_BOUNDS } from '@/constants/fees';
import type { TradeSide } from '../tradeDialog.types';
import {
	parseTradeAmount,
	resolveAmountShortcut,
	resolveBuyBlurAdjustment,
} from '../tradeDialog.utils';

export interface UseTradeAmountOptions {
	open: boolean;
	side: TradeSide;
	isSubmitting: boolean;
	maxBuyable: number | null;
	availableHoldings: number;
	maxBuyQuantity: number | null;
}

/**
 * Amount input state for the trade dialog (#1610): text, touched flag,
 * blur clamping for buys, the MAX button and keyboard shortcuts.
 */
export function useTradeAmount({
	open,
	side,
	isSubmitting,
	maxBuyable,
	availableHoldings,
	maxBuyQuantity,
}: UseTradeAmountOptions) {
	const { t } = useTranslation();
	const [amountText, setAmountText] = useState('1');
	const [touched, setTouched] = useState(false);
	const [adjustmentNote, setAdjustmentNote] = useState<string | null>(null);

	const parsedAmount = useMemo(
		() => parseTradeAmount(amountText),
		[amountText]
	);

	/** Resets the input when the dialog opens, prefilling `initialAmount`. */
	const reset = useCallback((initialAmount?: number) => {
		setAmountText(
			initialAmount != null &&
				Number.isFinite(initialAmount) &&
				initialAmount > 0
				? String(initialAmount)
				: '1'
		);
		setTouched(false);
		setAdjustmentNote(null);
	}, []);

	// Keyboard shortcuts for amount adjustment.
	useEffect(() => {
		if (!open || isSubmitting) return;

		const handleAmountKey = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.repeat) return;
			const activeEl = document.activeElement;
			if (
				!(activeEl instanceof HTMLInputElement) ||
				activeEl.getAttribute('data-testid') !== 'trade-dialog-amount'
			) {
				return;
			}
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			const next = resolveAmountShortcut(
				event.key,
				event.shiftKey,
				amountText
			);
			if (next === null) return;
			event.preventDefault();
			setAmountText(next);
			setTouched(true);
		};
		window.addEventListener('keydown', handleAmountKey);
		return () => window.removeEventListener('keydown', handleAmountKey);
	}, [open, isSubmitting, amountText]);

	const handleChange = useCallback((value: string) => {
		setAmountText(value);
		setTouched(true);
		setAdjustmentNote(null);
	}, []);

	const handleBlur = useCallback(() => {
		setTouched(true);
		if (side === 'buy') {
			const adjustment = resolveBuyBlurAdjustment(amountText, maxBuyable, t);
			if (adjustment.value !== null) setAmountText(adjustment.value);
			setAdjustmentNote(adjustment.note);
			return;
		}
		// Sell side also respects the global quantity bounds.
		const normalized = amountText.trim();
		if (!normalized || !Number.isFinite(Number(normalized))) return;
		const parsed = Math.round(Number(normalized));
		if (parsed < BUY_QUANTITY_BOUNDS.MIN_QTY) {
			setAmountText(String(BUY_QUANTITY_BOUNDS.MIN_QTY));
		} else if (parsed > BUY_QUANTITY_BOUNDS.MAX_QTY) {
			setAmountText(String(BUY_QUANTITY_BOUNDS.MAX_QTY));
		} else if (parsed !== Number(normalized)) {
			setAmountText(String(parsed));
		}
	}, [amountText, maxBuyable, side, t]);

	const handleMaxClick = useCallback(() => {
		setTouched(true);
		if (side === 'sell') {
			setAmountText(String(Math.max(0, availableHoldings)));
		} else {
			const buyMax = Math.min(
				maxBuyable ?? BUY_QUANTITY_BOUNDS.MAX_QTY,
				maxBuyQuantity ?? BUY_QUANTITY_BOUNDS.MAX_QTY
			);
			setAmountText(String(Math.max(0, buyMax)));
		}
	}, [side, availableHoldings, maxBuyable, maxBuyQuantity]);

	return {
		amountText,
		parsedAmount,
		touched,
		adjustmentNote,
		reset,
		handleChange,
		handleBlur,
		handleMaxClick,
	};
}
