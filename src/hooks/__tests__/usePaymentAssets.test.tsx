import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHookWithProviders } from '@/test';
import {
	ALLOWLISTED_PAYMENT_ASSETS,
	usePaymentAssets,
} from '@/hooks/usePaymentAssets';
import type { OracleStatus } from '@/types/oracle';

const mocks = vi.hoisted(() => ({
	getOracleStatus: vi.fn(),
}));

vi.mock('@/services/oracle.service', () => ({
	oracleService: {
		getOracleStatus: mocks.getOracleStatus,
	},
}));

function oracleStatus(asset: string, overrides: Partial<OracleStatus> = {}): OracleStatus {
	return {
		asset,
		priceStroops: 12_500_000,
		priceXlm: 1.25,
		source: 'primary',
		sourceName: 'Primary Oracle Feed',
		status: 'healthy',
		updatedAt: Date.now(),
		ageMs: 1000,
		deviationBps: 10,
		deviationPercent: 0.1,
		isStale: false,
		isFallback: false,
		maxStaleAgeMs: 300_000,
		...overrides,
	};
}

describe('usePaymentAssets (#1634)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.getOracleStatus.mockImplementation(async (asset: string) =>
			oracleStatus(asset)
		);
	});

	it('loads allowlisted assets and selects XLM by default', async () => {
		const { result } = renderHookWithProviders(() => usePaymentAssets());

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.assets).toHaveLength(ALLOWLISTED_PAYMENT_ASSETS.length);
		expect(result.current.selectedAsset.code).toBe('XLM');
		expect(result.current.assets.map(asset => asset.code)).toEqual([
			'XLM',
			'USDC',
			'EURC',
			'WETH',
		]);
	});

	it('attaches oracle status to each asset after the query resolves', async () => {
		mocks.getOracleStatus.mockImplementation(async (asset: string) =>
			oracleStatus(asset, { status: asset === 'USDC' ? 'stale' : 'healthy' })
		);

		const { result } = renderHookWithProviders(() => usePaymentAssets());
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		const usdc = result.current.assets.find(asset => asset.code === 'USDC');
		expect(usdc?.oracleStatus?.status).toBe('stale');
		expect(mocks.getOracleStatus).toHaveBeenCalledTimes(
			ALLOWLISTED_PAYMENT_ASSETS.length
		);
	});

	it('selects a different payment asset', async () => {
		const { result } = renderHookWithProviders(() => usePaymentAssets('USDC'));
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.selectedAsset.code).toBe('USDC');

		act(() => {
			result.current.selectAsset('EURC');
		});

		expect(result.current.selectedAsset.code).toBe('EURC');
	});

	it('falls back to the first asset when the selected code is unknown', async () => {
		const { result } = renderHookWithProviders(() => usePaymentAssets('NOPE'));
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.selectedAsset.code).toBe('XLM');
	});

	it('uses the shared oracle query key', async () => {
		const { queryClient } = renderHookWithProviders(() => usePaymentAssets());
		await waitFor(() =>
			expect(queryClient.getQueryData(['oracle', 'allPaymentAssets'])).toBeTruthy()
		);
	});

	it('keeps assets available when an oracle lookup fails', async () => {
		mocks.getOracleStatus.mockRejectedValue(new Error('oracle unavailable'));

		const { result } = renderHookWithProviders(() => usePaymentAssets());

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.assets).toHaveLength(ALLOWLISTED_PAYMENT_ASSETS.length);
		expect(result.current.selectedAsset.code).toBe('XLM');
	});

	it('refetches oracle status when the query is invalidated', async () => {
		const { queryClient } = renderHookWithProviders(() => usePaymentAssets());
		await waitFor(() =>
			expect(mocks.getOracleStatus).toHaveBeenCalledTimes(
				ALLOWLISTED_PAYMENT_ASSETS.length
			)
		);

		await act(async () => {
			await queryClient.invalidateQueries({
				queryKey: ['oracle', 'allPaymentAssets'],
			});
		});

		await waitFor(() =>
			expect(mocks.getOracleStatus).toHaveBeenCalledTimes(
				ALLOWLISTED_PAYMENT_ASSETS.length * 2
			)
		);
	});
});
