import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import {
	useStakeVaultMutation,
	useUnstakeVaultMutation,
	useVaultStakes,
} from '@/hooks/useStakingVault';
import { queryKeys } from '@/lib/queryKeys';
import type {
	StakeVaultVariables,
	UnstakeVaultVariables,
	VaultStake,
	VaultStakesResponse,
} from '@/services/stakingVault.service';
import { WALLET_ERROR_COPY } from '@/utils/errorHandling.utils';

const mocks = vi.hoisted(() => ({
	fetchVaultStakes: vi.fn(),
	submitStakeKeys: vi.fn(),
	submitUnstakeKeys: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	toastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/stakingVault.service', () => ({
	fetchVaultStakes: mocks.fetchVaultStakes,
	submitStakeKeys: mocks.submitStakeKeys,
	submitUnstakeKeys: mocks.submitUnstakeKeys,
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
		message: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: mocks.toastTransactionSuccess,
	},
}));

const WALLET = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const KEY_ID = 'key-1';

const STAKE: VaultStake = {
	id: 'stake-1',
	keyId: KEY_ID,
	stakedAmount: 2,
	lockExpiresAt: '2027-01-01T00:00:00.000Z',
	accruedRewards: 1.5,
	rewardPoolBalance: 100,
};

describe('staking vault hooks (#1568)', () => {
	beforeEach(() => {
		mocks.fetchVaultStakes.mockReset();
		mocks.submitStakeKeys.mockReset();
		mocks.submitUnstakeKeys.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
		mocks.toastTransactionSuccess.mockReset();
	});

	describe('useVaultStakes', () => {
		it('fetches stakes for the wallet and key under the vault query key', async () => {
			const response: VaultStakesResponse = { stakes: [STAKE] };
			mocks.fetchVaultStakes.mockResolvedValue(response);

			const { result, queryClient } = renderHookWithProviders(() =>
				useVaultStakes(WALLET, KEY_ID)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));

			expect(mocks.fetchVaultStakes).toHaveBeenCalledWith(KEY_ID, WALLET);
			expect(result.current.data).toEqual(response);
			expect(
				queryClient.getQueryData(
					queryKeys.stakingVault.stakes(WALLET, KEY_ID)
				)
			).toEqual(response);
		});

		it('stays idle when the wallet or key id is missing', () => {
			const first = renderHookWithProviders(() =>
				useVaultStakes('', KEY_ID)
			);
			const second = renderHookWithProviders(() =>
				useVaultStakes(WALLET, '')
			);

			expect(first.result.current.fetchStatus).toBe('idle');
			expect(second.result.current.fetchStatus).toBe('idle');
			expect(mocks.fetchVaultStakes).not.toHaveBeenCalled();
		});

		it('surfaces query failure without retrying', async () => {
			mocks.fetchVaultStakes.mockRejectedValue(new Error('vault down'));

			const { result } = renderHookWithProviders(() =>
				useVaultStakes(WALLET, KEY_ID)
			);

			await waitFor(() => expect(result.current.isError).toBe(true));

			expect(result.current.error).toBeInstanceOf(Error);
			expect(mocks.fetchVaultStakes).toHaveBeenCalledTimes(1);
		});
	});

	describe('useStakeVaultMutation', () => {
		const variables: StakeVaultVariables = {
			keyId: KEY_ID,
			wallet: WALLET,
			amount: 3,
			lockPeriodDays: 30,
		};

		it('submits the stake, invalidates caches and shows a success toast', async () => {
			mocks.submitStakeKeys.mockResolvedValue({
				success: true,
				hash: 'stake-hash',
				explorerUrl: 'https://stellar.expert/explorer/testnet/tx/stake-hash',
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useStakeVaultMutation(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(variables);
			});

			expect(mocks.submitStakeKeys).toHaveBeenCalledWith(variables);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.stakingVault.stakes(WALLET, KEY_ID),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.holdings(WALLET),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.stakingPositions(WALLET),
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Keys staked successfully',
				undefined,
				'stake-hash',
				'https://stellar.expert/explorer/testnet/tx/stake-hash'
			);
			await waitFor(() => expect(result.current.isSuccess).toBe(true));
		});

		it('exposes a pending state and ignores duplicate submissions while pending', async () => {
			const deferred = createDeferred<{
				success: true;
				hash: string;
				explorerUrl: string;
			}>();
			mocks.submitStakeKeys.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useStakeVaultMutation(WALLET)
			);

			act(() => {
				result.current.mutate(variables);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(variables);
			});
			expect(mocks.submitStakeKeys).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({
					success: true,
					hash: 'stake-hash',
					explorerUrl: 'https://stellar.expert/explorer/testnet/tx/stake-hash',
				});
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
		});

		it('maps a rejected signature to an error toast without invalidating', async () => {
			mocks.submitStakeKeys.mockRejectedValue(
				new Error('User rejected signature')
			);

			const { result, queryClient } = renderHookWithProviders(() =>
				useStakeVaultMutation(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(result.current.mutateAsync(variables)).rejects.toThrow(
					'User rejected signature'
				);
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_REJECTED
			);
			expect(mocks.toastSuccess).not.toHaveBeenCalled();
			expect(invalidateSpy).not.toHaveBeenCalled();
		});

		it('rejects a resolved submission without a transaction hash', async () => {
			mocks.submitStakeKeys.mockResolvedValue({ success: true });
			const { result } = renderHookWithProviders(() =>
				useStakeVaultMutation(WALLET)
			);

			await act(async () => {
				await expect(result.current.mutateAsync(variables)).rejects.toThrow(
					'On-chain mutation resolved without a transaction hash'
				);
			});

			expect(mocks.toastTransactionSuccess).not.toHaveBeenCalled();
		});
	});

	describe('useUnstakeVaultMutation', () => {
		const variables: UnstakeVaultVariables = {
			keyId: KEY_ID,
			wallet: WALLET,
			stakeId: STAKE.id,
		};

		it('withdraws the stake, invalidates caches and shows a success toast', async () => {
			mocks.submitUnstakeKeys.mockResolvedValue({
				success: true,
				hash: 'unstake-hash',
				explorerUrl: 'https://stellar.expert/explorer/testnet/tx/unstake-hash',
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useUnstakeVaultMutation(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(variables);
			});

			expect(mocks.submitUnstakeKeys).toHaveBeenCalledWith(variables);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.stakingVault.stakes(WALLET, KEY_ID),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.holdings(WALLET),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.stakingPositions(WALLET),
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Stake withdrawn successfully',
				undefined,
				'unstake-hash',
				'https://stellar.expert/explorer/testnet/tx/unstake-hash'
			);
		});

		it('shows an error toast when unstaking fails', async () => {
			mocks.submitUnstakeKeys.mockRejectedValue(new Error('locked stake'));

			const { result } = renderHookWithProviders(() =>
				useUnstakeVaultMutation(WALLET)
			);

			await act(async () => {
				await expect(result.current.mutateAsync(variables)).rejects.toThrow(
					'locked stake'
				);
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
			expect(mocks.toastSuccess).not.toHaveBeenCalled();
		});
	});
});
