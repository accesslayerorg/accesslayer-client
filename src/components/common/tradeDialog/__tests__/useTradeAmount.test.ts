import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
	useTradeAmount,
	type UseTradeAmountOptions,
} from '../hooks/useTradeAmount';

const options: UseTradeAmountOptions = {
	open: true,
	side: 'buy',
	isSubmitting: false,
	maxBuyable: null,
	availableHoldings: 4,
	maxBuyQuantity: null,
};

describe('useTradeAmount (#1610)', () => {
	it('resets to the initial amount when the dialog opens', () => {
		const { result } = renderHook(() => useTradeAmount(options));
		act(() => result.current.reset(3));
		expect(result.current.amountText).toBe('3');
		expect(result.current.parsedAmount).toBe(3);
		act(() => result.current.reset(-1));
		expect(result.current.amountText).toBe('1');
		expect(result.current.touched).toBe(false);
	});

	it('marks the field touched on change and clamps buys on blur', () => {
		const { result } = renderHook(() => useTradeAmount(options));
		act(() => result.current.handleChange('0'));
		expect(result.current.touched).toBe(true);
		act(() => result.current.handleBlur());
		expect(result.current.amountText).toBe('1');
		expect(result.current.adjustmentNote).toBe(
			'Quantity adjusted to the minimum of 1.'
		);
	});

	it('MAX uses holdings for sells and the per-transaction cap for buys', () => {
		const sell = renderHook(() =>
			useTradeAmount({ ...options, side: 'sell' })
		);
		act(() => sell.result.current.handleMaxClick());
		expect(sell.result.current.amountText).toBe('4');

		const buy = renderHook(() =>
			useTradeAmount({ ...options, maxBuyQuantity: 7 })
		);
		act(() => buy.result.current.handleMaxClick());
		expect(buy.result.current.amountText).toBe('7');
	});

	it('applies keyboard shortcuts only while the amount input has focus', () => {
		const input = document.createElement('input');
		input.setAttribute('data-testid', 'trade-dialog-amount');
		document.body.appendChild(input);
		const { result } = renderHook(() => useTradeAmount(options));

		act(() => {
			window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
		});
		expect(result.current.amountText).toBe('1');

		input.focus();
		act(() => {
			window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
		});
		expect(result.current.amountText).toBe('10');
		input.remove();
	});
});
