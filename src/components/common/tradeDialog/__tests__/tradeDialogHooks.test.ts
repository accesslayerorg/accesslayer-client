import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useNetworkFeeEstimate } from '../hooks/useNetworkFeeEstimate';
import { usePricePreview } from '../hooks/usePricePreview';
import {
	useTradeQuote,
	type UseTradeQuoteOptions,
} from '../hooks/useTradeQuote';

const fetchPricePreview = vi.hoisted(() => vi.fn());
const fetchTradeNetworkFeeEstimate = vi.hoisted(() => vi.fn());

vi.mock('@/utils/pricePreview.utils', () => ({ fetchPricePreview }));
vi.mock('@/utils/transactionFee.utils', async importOriginal => ({
	...(await importOriginal<typeof import('@/utils/transactionFee.utils')>()),
	fetchTradeNetworkFeeEstimate,
}));

afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe('useNetworkFeeEstimate (#1610)', () => {
	it('is idle while closed and reports errors without a provider', () => {
		const closed = renderHook(() =>
			useNetworkFeeEstimate({
				open: false,
				amountValid: true,
				provider: undefined,
				parsedAmount: 1,
				side: 'buy',
			})
		);
		expect(closed.result.current.estimate.status).toBe('idle');

		const noProvider = renderHook(() =>
			useNetworkFeeEstimate({
				open: true,
				amountValid: true,
				provider: undefined,
				parsedAmount: 1,
				side: 'buy',
			})
		);
		expect(noProvider.result.current.networkFeeCopy).toBe(
			'Cannot estimate network fee'
		);
	});

	it('loads the estimate from the provider', async () => {
		fetchTradeNetworkFeeEstimate.mockResolvedValue(0.0001);
		const provider = {} as never;
		const { result } = renderHook(() =>
			useNetworkFeeEstimate({
				open: true,
				amountValid: true,
				provider,
				parsedAmount: 2,
				side: 'sell',
			})
		);
		await waitFor(() =>
			expect(result.current.estimate.status).toBe('success')
		);
		expect(fetchTradeNetworkFeeEstimate).toHaveBeenCalledWith(
			{},
			{ side: 'sell', amount: 2 }
		);
	});
});

describe('usePricePreview (#1610)', () => {
	it('fetches a debounced preview for buys only', async () => {
		vi.useFakeTimers();
		fetchPricePreview.mockResolvedValue({ totalCostStroops: 123 });
		const { result } = renderHook(() =>
			usePricePreview({
				side: 'buy',
				parsedAmount: 2,
				keyPriceStroops: 50,
				currentSupply: 10,
				protocolFeeBps: 100,
				creatorFeeBps: 100,
			})
		);
		expect(fetchPricePreview).not.toHaveBeenCalled();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(200);
		});
		expect(fetchPricePreview).toHaveBeenCalledTimes(1);
		expect(result.current.pricePreview).toEqual({ totalCostStroops: 123 });

		const sell = renderHook(() =>
			usePricePreview({
				side: 'sell',
				parsedAmount: 2,
				keyPriceStroops: 50,
				currentSupply: 10,
				protocolFeeBps: 100,
				creatorFeeBps: 100,
			})
		);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(200);
		});
		expect(sell.result.current.pricePreview).toBeNull();
		expect(fetchPricePreview).toHaveBeenCalledTimes(1);
	});

	it('surfaces errors and supports retry', async () => {
		vi.useFakeTimers();
		fetchPricePreview.mockRejectedValue(new Error('boom'));
		const { result } = renderHook(() =>
			usePricePreview({
				side: 'buy',
				parsedAmount: 1,
				keyPriceStroops: 50,
				currentSupply: 0,
				protocolFeeBps: 0,
				creatorFeeBps: 0,
			})
		);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(200);
		});
		expect(result.current.previewError).toBe('boom');
		act(() => result.current.retry());
		expect(result.current.previewError).toBeNull();
		expect(result.current.previewLoading).toBe(true);
	});
});

describe('useTradeQuote (#1610)', () => {
	const base: UseTradeQuoteOptions = {
		side: 'buy',
		parsedAmount: 2,
		amountValid: true,
		keyPriceStroops: 1_000,
		currentSupply: 100,
		createdAtLedger: null,
		currentLedger: null,
		launchPenaltyBps: null,
		pricePreview: null,
		slippageTolerancePercent: 1,
		keyConfig: null,
		circuitBreakerThresholdPercent: null,
		circuitBreakerThresholdBps: null,
		dynamicFeeRates: { protocolFeeBps: 100, creatorRoyaltyBps: 100 },
		xlmUsdRate: null,
	};

	it('estimates the buy total and slippage bounds', () => {
		const { result } = renderHook(() => useTradeQuote(base));
		expect(result.current.estimatedTotalStroops).toBe(2_000);
		expect(result.current.slippageReferencePriceStroops).toBe(2_000);
		expect(result.current.slippageBounds?.maxPriceStroops).toBeGreaterThan(
			2_000
		);
		expect(result.current.estimatedProceedsStroops).toBeNull();
	});

	it('prefers the price preview total as the buy reference', () => {
		const { result } = renderHook(() =>
			useTradeQuote({
				...base,
				pricePreview: {
					totalCostStroops: 2_500,
				} as UseTradeQuoteOptions['pricePreview'],
			})
		);
		expect(result.current.slippageReferencePriceStroops).toBe(2_500);
	});

	it('has no fee breakdown for an invalid amount', () => {
		const { result } = renderHook(() =>
			useTradeQuote({ ...base, amountValid: false })
		);
		expect(result.current.dynamicFeeBreakdown).toBeNull();
		expect(result.current.priceImpactPercent).toBe(0);
	});
});
