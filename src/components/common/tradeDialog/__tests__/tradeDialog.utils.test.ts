import { describe, expect, it } from 'vitest';
import {
	getConfirmLabel,
	getTradeDescription,
	getTradeTitle,
	getUnavailableReason,
	isNonceTradeSide,
	mergeFeeRates,
	parseTradeAmount,
	PRICE_FLOOR_BLOCKED_MESSAGE,
	resolveAmountShortcut,
	resolveBuyBlurAdjustment,
	resolveFloorActive,
	validateTradeAmount,
	type TradeAmountValidationInput,
} from '../tradeDialog.utils';

const valid: TradeAmountValidationInput = {
	amountText: '2',
	parsedAmount: 2,
	side: 'buy',
	availableHoldings: 5,
	atCap: false,
	maxBuyable: null,
	maxBuyQuantity: null,
	availableSupply: null,
	isPaused: false,
	keyFreeze: null,
	isFloorActive: false,
};

describe('validateTradeAmount (#1610)', () => {
	it('accepts a valid amount', () => {
		expect(validateTradeAmount(valid)).toBeNull();
	});

	it('enforces the buy minimum and empty input', () => {
		expect(
			validateTradeAmount({ ...valid, amountText: '', parsedAmount: NaN })
		).toBe('Please enter an amount.');
		expect(
			validateTradeAmount({ ...valid, amountText: '0', parsedAmount: 0 })
		).toBe('Minimum quantity is 1');
		expect(
			validateTradeAmount({
				...valid,
				side: 'sell',
				amountText: ' ',
				parsedAmount: NaN,
			})
		).toBe('Please enter an amount.');
		expect(
			validateTradeAmount({
				...valid,
				side: 'sell',
				amountText: 'abc',
				parsedAmount: NaN,
			})
		).toBe('Amount must be a valid number.');
	});

	it('orders blocking reasons like the original dialog', () => {
		expect(
			validateTradeAmount({
				...valid,
				keyFreeze: {
					reason: 'Frozen.',
				} as TradeAmountValidationInput['keyFreeze'],
			})
		).toBe('Frozen. Trading resumes when the freeze lifts.');
		expect(
			validateTradeAmount({ ...valid, side: 'sell', isFloorActive: true })
		).toBe(PRICE_FLOOR_BLOCKED_MESSAGE);
		expect(validateTradeAmount({ ...valid, isPaused: true })).toBe(
			'Trading is currently suspended because the contract is paused.'
		);
		expect(validateTradeAmount({ ...valid, atCap: true })).toBe(
			'You have reached the maximum holding cap for this creator.'
		);
		expect(validateTradeAmount({ ...valid, maxBuyable: 1 })).toBe(
			'You can only buy up to 1 more key (holding cap).'
		);
		expect(validateTradeAmount({ ...valid, maxBuyQuantity: 1 })).toBe(
			'Maximum 1 keys per transaction for this key'
		);
		expect(validateTradeAmount({ ...valid, availableSupply: 1 })).toBe(
			'Exceeds available supply'
		);
		expect(
			validateTradeAmount({
				...valid,
				side: 'sell',
				amountText: '9',
				parsedAmount: 9,
			})
		).toBe("You can't sell more than your holdings (5 keys).");
	});
});

describe('trade dialog copy (#1610)', () => {
	it('keeps titles, descriptions and confirm labels', () => {
		expect(getTradeTitle('stake')).toBe('Stake keys');
		expect(getTradeDescription('transfer', 'Lena')).toBe(
			'Transfer creator keys for Lena.'
		);
		const base = {
			side: 'buy' as const,
			isCircuitBreakerBreached: false,
			atCap: false,
			frozen: false,
			isPaused: false,
			isFloorActive: false,
		};
		expect(getConfirmLabel(base)).toBe('Confirm buy');
		expect(getConfirmLabel({ ...base, isCircuitBreakerBreached: true })).toBe(
			'Circuit Breaker Tripped'
		);
		expect(
			getConfirmLabel({ ...base, side: 'sell', isFloorActive: true })
		).toBe('Price Floor Active');
		expect(getConfirmLabel({ ...base, side: 'stake', frozen: true })).toBe(
			'Key frozen'
		);
	});

	it('explains why the confirm action is unavailable', () => {
		const base = {
			simulatedBlockedReason: null,
			keyFreeze: null,
			globalPaused: false,
			side: 'buy' as const,
			isFloorActive: false,
		};
		expect(getUnavailableReason(base)).toBe('Trading is currently paused');
		expect(getUnavailableReason({ ...base, globalPaused: true })).toBe(
			'Platform Paused'
		);
		expect(
			getUnavailableReason({ ...base, simulatedBlockedReason: 'Sim' })
		).toBe('Sim');
	});
});

describe('amount helpers (#1610)', () => {
	it('parses amounts', () => {
		expect(parseTradeAmount(' 3 ')).toBe(3);
		expect(parseTradeAmount('')).toBeNaN();
	});

	it('maps keyboard shortcuts', () => {
		expect(resolveAmountShortcut('4', false, '1')).toBe('5');
		expect(resolveAmountShortcut('!', true, '1')).toBe('10');
		expect(resolveAmountShortcut('+', false, '2')).toBe('3');
		expect(resolveAmountShortcut('-', false, '1')).toBe('1');
		expect(resolveAmountShortcut('a', false, '1')).toBeNull();
	});

	it('clamps buy quantities on blur with a note', () => {
		expect(resolveBuyBlurAdjustment('0', null)).toEqual({
			value: '1',
			note: 'Quantity adjusted to the minimum of 1.',
		});
		expect(resolveBuyBlurAdjustment('50', 3)).toEqual({
			value: '3',
			note: 'Quantity adjusted to the maximum of 3.',
		});
		expect(resolveBuyBlurAdjustment('2', null)).toEqual({
			value: null,
			note: null,
		});
	});

	it('resolves the price floor and nonce sides', () => {
		expect(resolveFloorActive(undefined, 100, 150)).toBe(true);
		expect(resolveFloorActive(undefined, 200, 150)).toBe(false);
		expect(resolveFloorActive(false, 100, 150)).toBe(false);
		expect(isNonceTradeSide('stake')).toBe(false);
		expect(isNonceTradeSide('transfer')).toBe(true);
	});

	it('merges partial fee rates over defaults', () => {
		expect(
			mergeFeeRates(
				{ protocolFeeBps: 100, creatorRoyaltyBps: 200 },
				{ protocolFeeBps: 50 }
			)
		).toEqual({
			baseFeeBps: undefined,
			volumeTierDiscountBps: undefined,
			protocolFeeBps: 50,
			creatorRoyaltyBps: 200,
		});
	});
});
