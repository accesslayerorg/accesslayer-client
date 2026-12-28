import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTradeMutation } from '@/hooks/useWallet';
import { queryKeys } from '@/lib/queryKeys';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';

const mockSigner = { type: 'extension' as const, getPublicKey: vi.fn(), sign: vi.fn() };
vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
		isConnected: true,
		loading: false,
		activeSigner: mockSigner,
	}),
}));
vi.mock('@/services/creatorKeysContract.service', () => ({
	creatorKeysContractService: { tradeKeys: vi.fn() },
}));
vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn(), transactionSuccess: vi.fn() },
}));

const ADDRESS = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

describe('useTradeMutation (#1550)', () => {
	let queryClient: QueryClient;
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	beforeEach(() => {
		vi.clearAllMocks();
		queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
		queryClient.setQueryData(queryKeys.wallet.holdings(ADDRESS), [
			{ creatorId: 'c1', creatorName: 'Alice', quantity: 5, currentPriceStroops: 1000 },
		]);
	});

	it('submits buy trade with maxPriceStroops and returns real txHash', async () => {
		vi.mocked(creatorKeysContractService.tradeKeys).mockResolvedValue({ success: true, txHash: 'real-buy-hash' });
		const { result } = renderHook(() => useTradeMutation(ADDRESS), { wrapper });
		let res: { success: boolean; txHash: string } | undefined;
		await act(async () => {
			res = await result.current.mutateAsync({
				creatorId: 'c1',
				amount: 2,
				priceStroops: 1000,
				price: 0.0001,
				maxPriceStroops: 1050,
			});
		});
		expect(res).toEqual({ success: true, txHash: 'real-buy-hash' });
		expect(creatorKeysContractService.tradeKeys).toHaveBeenCalledWith(
			expect.objectContaining({ creatorId: 'c1', amount: 2, maxPriceStroops: 1050, signer: mockSigner })
		);
	});

	it('submits sell trade with minPriceStroops and rolls back optimistic holdings on failure', async () => {
		vi.mocked(creatorKeysContractService.tradeKeys).mockRejectedValue(new Error('User rejected signature'));
		const { result } = renderHook(() => useTradeMutation(ADDRESS), { wrapper });
		await act(async () => {
			await expect(
				result.current.mutateAsync({
					creatorId: 'c1',
					amount: -2,
					priceStroops: 1000,
					price: 0.0001,
					minPriceStroops: 950,
				})
			).rejects.toThrow('User rejected signature');
		});
		expect(creatorKeysContractService.tradeKeys).toHaveBeenCalledWith(
			expect.objectContaining({ amount: -2, minPriceStroops: 950 })
		);
		await waitFor(() => {
			const holdings = queryClient.getQueryData<Array<{ quantity: number }>>(queryKeys.wallet.holdings(ADDRESS));
			expect(holdings?.[0]?.quantity).toBe(5);
		});
	});
});
