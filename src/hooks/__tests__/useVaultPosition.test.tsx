import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import { useVaultAction, useVaultPosition } from '@/hooks/useVaultPosition';
import { queryKeys } from '@/lib/queryKeys';
import type {
	VaultAction,
	VaultActionVariables,
	VaultPosition,
} from '@/services/vaultBorrow.service';

const mocks = vi.hoisted(() => ({
	fetchVaultPosition: vi.fn(),
	submitVaultAction: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/vaultBorrow.service', () => ({
	fetchVaultPosition: mocks.fetchVaultPosition,
	submitVaultAction: mocks.submitVaultAction,
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
		message: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: vi.fn(),
	},
}));

const WALLET = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

function makePosition(overrides: Partial<VaultPosition> = {}): VaultPosition {
	return {
		collateral: 100,
		debt: 40,
		interest: 10,
		healthFactor: 2,
		liquidationPrice: 0.5,
		collateralValueXlm: 100,
		...overrides,
	};
}

describe('vault position hooks (#1568)', () => {
	beforeEach(() => {
		mocks.fetchVaultPosition.mockReset();
		mocks.submitVaultAction.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
	});

	describe('useVaultPosition', () => {
		it('fetches the position for a connected wallet under the vault query key', async () => {
			const position = makePosition();
			mocks.fetchVaultPosition.mockResolvedValue(position);

			const { result, queryClient } = renderHookWithProviders(() =>
				useVaultPosition(WALLET)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));

			expect(mocks.fetchVaultPosition).toHaveBeenCalledWith(WALLET);
			expect(result.current.data).toEqual(position);
			expect(
				queryClient.getQueryData(queryKeys.wallet.vaultPosition(WALLET))
			).toEqual(position);
		});

		it('stays idle without a wallet address', () => {
			const { result } = renderHookWithProviders(() => useVaultPosition(''));

			expect(result.current.fetchStatus).toBe('idle');
			expect(mocks.fetchVaultPosition).not.toHaveBeenCalled();
		});

		it('surfaces query failure', async () => {
			mocks.fetchVaultPosition.mockRejectedValue(new Error('rpc timeout'));

			const { result } = renderHookWithProviders(() =>
				useVaultPosition(WALLET)
			);

			await waitFor(() => expect(result.current.isError).toBe(true));

			expect(result.current.error).toBeInstanceOf(Error);
			expect(mocks.fetchVaultPosition).toHaveBeenCalledTimes(1);
		});
	});

	describe('useVaultAction', () => {
		const cases: Array<{
			action: VaultAction;
			amount: number;
			expected: Pick<VaultPosition, 'collateral' | 'debt' | 'healthFactor'>;
		}> = [
			{
				action: 'deposit',
				amount: 25,
				expected: { collateral: 125, debt: 40, healthFactor: 2.5 },
			},
			{
				action: 'withdraw',
				amount: 150,
				expected: { collateral: 0, debt: 40, healthFactor: 0 },
			},
			{
				action: 'borrow',
				amount: 20,
				expected: { collateral: 100, debt: 60, healthFactor: 100 / 70 },
			},
			{
				action: 'repay',
				amount: 100,
				expected: { collateral: 100, debt: 0, healthFactor: 10 },
			},
		];

		it.each(cases)(
			'optimistically applies $action and commits the returned position',
			async ({ action, amount, expected }) => {
				const deferred = createDeferred<{ position?: VaultPosition }>();
				mocks.submitVaultAction.mockReturnValue(deferred.promise);

				const { result, queryClient } = renderHookWithProviders(() =>
					useVaultAction(WALLET)
				);
				queryClient.setQueryData(
					queryKeys.wallet.vaultPosition(WALLET),
					makePosition()
				);

				const variables: VaultActionVariables = {
					address: WALLET,
					action,
					amount,
				};

				act(() => {
					result.current.mutate(variables);
				});

				await waitFor(() => {
					const cached = queryClient.getQueryData<VaultPosition>(
						queryKeys.wallet.vaultPosition(WALLET)
					);
					expect(cached?.collateral).toBe(expected.collateral);
					expect(cached?.debt).toBe(expected.debt);
				});

				const optimistic = queryClient.getQueryData<VaultPosition>(
					queryKeys.wallet.vaultPosition(WALLET)
				);
				expect(optimistic?.healthFactor).toBeCloseTo(
					expected.healthFactor,
					5
				);
				expect(optimistic?.collateralValueXlm).toBe(expected.collateral);
				expect(result.current.isPending).toBe(true);

				const committed = makePosition({
					collateral: expected.collateral,
					debt: expected.debt,
					healthFactor: expected.healthFactor,
					collateralValueXlm: expected.collateral,
				});
				await act(async () => {
					deferred.resolve({ position: committed });
					await deferred.promise;
				});

				await waitFor(() => expect(result.current.isSuccess).toBe(true));
				expect(
					queryClient.getQueryData(queryKeys.wallet.vaultPosition(WALLET))
				).toEqual(committed);
				expect(mocks.submitVaultAction).toHaveBeenCalledWith(variables);
				expect(mocks.toastSuccess).toHaveBeenCalledWith(
					'Vault position updated'
				);
			}
		);

		it('rolls back the optimistic update and shows the error toast on failure', async () => {
			const deferred = createDeferred<{ position?: VaultPosition }>();
			mocks.submitVaultAction.mockReturnValue(deferred.promise);

			const { result, queryClient } = renderHookWithProviders(() =>
				useVaultAction(WALLET)
			);
			const previous = makePosition();
			queryClient.setQueryData(
				queryKeys.wallet.vaultPosition(WALLET),
				previous
			);

			const promise = result.current.mutateAsync({
				address: WALLET,
				action: 'borrow',
				amount: 25,
			});

			await waitFor(() => {
				const cached = queryClient.getQueryData<VaultPosition>(
					queryKeys.wallet.vaultPosition(WALLET)
				);
				expect(cached?.debt).toBe(65);
			});

			await act(async () => {
				deferred.reject(new Error('Insufficient collateral'));
				await expect(promise).rejects.toThrow('Insufficient collateral');
			});

			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(
				queryClient.getQueryData(queryKeys.wallet.vaultPosition(WALLET))
			).toEqual(previous);
			expect(mocks.toastError).toHaveBeenCalledWith(
				'Insufficient collateral'
			);
			expect(mocks.toastSuccess).not.toHaveBeenCalled();
		});

		it('invalidates the vault query when the response omits a position', async () => {
			mocks.submitVaultAction.mockResolvedValue({});

			const { result, queryClient } = renderHookWithProviders(() =>
				useVaultAction(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync({
					address: WALLET,
					action: 'deposit',
					amount: 5,
				});
			});

			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.vaultPosition(WALLET),
			});
		});

		it('ignores duplicate submissions while pending and uses a fallback error message', async () => {
			const deferred = createDeferred<{ position?: VaultPosition }>();
			mocks.submitVaultAction.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useVaultAction(WALLET)
			);
			const variables: VaultActionVariables = {
				address: WALLET,
				action: 'deposit',
				amount: 10,
			};

			act(() => {
				result.current.mutate(variables);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(variables);
			});
			expect(mocks.submitVaultAction).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.reject('not an error instance');
				await deferred.promise.catch(() => {});
			});
			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(mocks.toastError).toHaveBeenCalledWith('Vault action failed');
		});
	});
});
