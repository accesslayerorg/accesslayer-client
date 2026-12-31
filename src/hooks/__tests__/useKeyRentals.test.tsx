import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import {
	useAvailableRentals,
	useClaimCollateralMutation,
	useEndRentalMutation,
	useIsActiveRenter,
	useKeyRentalsEnabled,
	useListRentalMutation,
	useRentKeyMutation,
	useWalletRentals,
} from '@/hooks/useKeyRentals';
import { queryKeys } from '@/lib/queryKeys';
import type { Signer } from '@/lib/signing/types';
import type {
	ListRentalInput,
	RentalListing,
	RentKeyInput,
} from '@/types/keyRental';
import { WALLET_ERROR_COPY } from '@/utils/errorHandling.utils';

const mocks = vi.hoisted(() => ({
	fetchAvailableRentals: vi.fn(),
	fetchWalletRentals: vi.fn(),
	isKeyRentalContractConfigured: vi.fn(),
	listRental: vi.fn(),
	rent: vi.fn(),
	endRental: vi.fn(),
	claimCollateral: vi.fn(),
	isActiveRenter: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	toastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/keyRental.service', () => ({
	fetchAvailableRentals: mocks.fetchAvailableRentals,
	fetchWalletRentals: mocks.fetchWalletRentals,
}));

vi.mock('@/services/keyRentalContract.service', () => ({
	isKeyRentalContractConfigured: mocks.isKeyRentalContractConfigured,
	keyRentalContractService: {
		listRental: mocks.listRental,
		rent: mocks.rent,
		endRental: mocks.endRental,
		claimCollateral: mocks.claimCollateral,
		isActiveRenter: mocks.isActiveRenter,
	},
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
const LISTING_ID = '42';

const SIGNER: Signer = {
	type: 'software',
	sign: vi.fn(async (xdr: string) => xdr),
	getPublicKey: vi.fn(async () => WALLET),
};

const LISTING: RentalListing = {
	id: LISTING_ID,
	keyId: KEY_ID,
	keyName: 'Creator Key',
	owner: WALLET,
	quantity: 2,
	feePerDayStroops: 10_000_000n,
	maxDays: 30,
	collateralStroops: 50_000_000n,
	status: 'listed',
	renter: null,
	rentedDays: null,
	rentedAtMs: null,
	expiresAtMs: null,
	graceEndsAtMs: null,
};

describe('key rental hooks (#1568)', () => {
	beforeEach(() => {
		mocks.fetchAvailableRentals.mockReset();
		mocks.fetchWalletRentals.mockReset();
		mocks.isKeyRentalContractConfigured.mockReset();
		mocks.listRental.mockReset();
		mocks.rent.mockReset();
		mocks.endRental.mockReset();
		mocks.claimCollateral.mockReset();
		mocks.isActiveRenter.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
		mocks.toastTransactionSuccess.mockReset();
		mocks.isKeyRentalContractConfigured.mockReturnValue(true);
	});

	it('reports whether the rental contract is configured', () => {
		mocks.isKeyRentalContractConfigured.mockReturnValueOnce(false);
		const disabled = renderHookWithProviders(() => useKeyRentalsEnabled());
		expect(disabled.result.current).toBe(false);

		const enabled = renderHookWithProviders(() => useKeyRentalsEnabled());
		expect(enabled.result.current).toBe(true);
	});

	describe('queries', () => {
		it('fetches available rentals under the available key', async () => {
			mocks.fetchAvailableRentals.mockResolvedValue([LISTING]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAvailableRentals()
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.fetchAvailableRentals).toHaveBeenCalledOnce();
			expect(
				queryClient.getQueryData(queryKeys.keyRentals.available())
			).toEqual([LISTING]);
		});

		it('disables available rentals when the contract is not configured', () => {
			mocks.isKeyRentalContractConfigured.mockReturnValue(false);

			const { result } = renderHookWithProviders(() =>
				useAvailableRentals()
			);

			expect(result.current.fetchStatus).toBe('idle');
			expect(mocks.fetchAvailableRentals).not.toHaveBeenCalled();
		});

		it('surfaces available rental query failures', async () => {
			mocks.fetchAvailableRentals.mockRejectedValue(
				new Error('rentals down')
			);

			const { result } = renderHookWithProviders(() =>
				useAvailableRentals()
			);

			await waitFor(() => expect(result.current.isError).toBe(true));
		});

		it('fetches wallet rentals for the given wallet', async () => {
			mocks.fetchWalletRentals.mockResolvedValue([LISTING]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useWalletRentals(WALLET)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.fetchWalletRentals).toHaveBeenCalledWith(WALLET);
			expect(
				queryClient.getQueryData(queryKeys.keyRentals.wallet(WALLET))
			).toEqual([LISTING]);
		});

		it('keeps wallet rentals idle without a wallet or contract and surfaces failures', async () => {
			const empty = renderHookWithProviders(() => useWalletRentals(null));
			expect(empty.result.current.fetchStatus).toBe('idle');
			expect(mocks.fetchWalletRentals).not.toHaveBeenCalled();

			mocks.fetchWalletRentals.mockRejectedValue(new Error('wallet failed'));
			const { result } = renderHookWithProviders(() =>
				useWalletRentals(WALLET)
			);
			await waitFor(() => expect(result.current.isError).toBe(true));
		});

		it('checks active renter status for a key and wallet', async () => {
			mocks.isActiveRenter.mockResolvedValue(true);

			const { result, queryClient } = renderHookWithProviders(() =>
				useIsActiveRenter(KEY_ID, WALLET)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.isActiveRenter).toHaveBeenCalledWith(WALLET, KEY_ID);
			expect(
				queryClient.getQueryData(
					queryKeys.keyRentals.activeRenter(KEY_ID, WALLET)
				)
			).toBe(true);
		});

		it('keeps the active renter query idle without wallet/key and surfaces failures', async () => {
			const idle = renderHookWithProviders(() =>
				useIsActiveRenter(KEY_ID, '')
			);
			expect(idle.result.current.fetchStatus).toBe('idle');
			expect(mocks.isActiveRenter).not.toHaveBeenCalled();

			mocks.isActiveRenter.mockRejectedValue(new Error('simulation failed'));
			const { result } = renderHookWithProviders(() =>
				useIsActiveRenter(KEY_ID, WALLET)
			);
			await waitFor(() => expect(result.current.isError).toBe(true));
		});
	});

	describe('useListRentalMutation', () => {
		const input: ListRentalInput = {
			keyId: KEY_ID,
			quantity: 2,
			feePerDayStroops: 10_000_000n,
			maxDays: 30,
			collateralStroops: 50_000_000n,
		};

		it('lists keys, invalidates rental caches and shows a success toast', async () => {
			mocks.listRental.mockResolvedValue({ hash: '0xtx' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useListRentalMutation(WALLET, SIGNER)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(input);
			});

			expect(mocks.listRental).toHaveBeenCalledWith(input, WALLET, SIGNER);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.keyRentals.all(),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['wallet'] });
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Keys listed for rent',
				undefined,
				'0xtx',
				expect.stringContaining('/tx/0xtx')
			);
		});

		it('requires a signer and maps the failure to an error toast', async () => {
			mocks.listRental.mockRejectedValue(
				new Error(
					'A connected wallet signer is required for rental transactions.'
				)
			);

			const { result } = renderHookWithProviders(() =>
				useListRentalMutation(WALLET, null)
			);

			await act(async () => {
				await expect(result.current.mutateAsync(input)).rejects.toThrow(
					'signer is required'
				);
			});

			expect(mocks.listRental).toHaveBeenCalledWith(input, WALLET, null);
			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
			expect(mocks.toastSuccess).not.toHaveBeenCalled();
		});

		it('prevents duplicate list submissions while pending', async () => {
			const deferred = createDeferred<{ hash: string | null }>();
			mocks.listRental.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useListRentalMutation(WALLET, SIGNER)
			);

			act(() => {
				result.current.mutate(input);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(input);
			});
			expect(mocks.listRental).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({ hash: '0xtx' });
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
		});
	});

	describe('useRentKeyMutation', () => {
		const input: RentKeyInput = { listingId: LISTING_ID, days: 7 };

		it('rents a listing and shows a success toast', async () => {
			mocks.rent.mockResolvedValue({ hash: '0xtx' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useRentKeyMutation(WALLET, SIGNER)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(input);
			});

			expect(mocks.rent).toHaveBeenCalledWith(input, WALLET, SIGNER);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.keyRentals.all(),
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Rental started',
				undefined,
				'0xtx',
				expect.stringContaining('/tx/0xtx')
			);
		});

		it('maps a rejected rental signature to an error toast', async () => {
			mocks.rent.mockRejectedValue(new Error('User rejected transaction'));

			const { result } = renderHookWithProviders(() =>
				useRentKeyMutation(WALLET, SIGNER)
			);

			await act(async () => {
				await expect(result.current.mutateAsync(input)).rejects.toThrow(
					'User rejected transaction'
				);
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_REJECTED
			);
		});
	});

	describe('useEndRentalMutation', () => {
		it('ends a rental and shows a success toast', async () => {
			mocks.endRental.mockResolvedValue({ hash: '0xtx' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useEndRentalMutation(WALLET, SIGNER)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(LISTING_ID);
			});

			expect(mocks.endRental).toHaveBeenCalledWith(
				LISTING_ID,
				WALLET,
				SIGNER
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.keyRentals.all(),
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Rental ended',
				'Keys and collateral returned',
				'0xtx',
				expect.stringContaining('/tx/0xtx')
			);
		});

		it('shows an error toast when ending a rental fails', async () => {
			mocks.endRental.mockRejectedValue(new Error('rental not expired'));

			const { result } = renderHookWithProviders(() =>
				useEndRentalMutation(WALLET, SIGNER)
			);

			await act(async () => {
				await expect(
					result.current.mutateAsync(LISTING_ID)
				).rejects.toThrow('rental not expired');
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
		});
	});

	describe('useClaimCollateralMutation', () => {
		it('claims collateral and shows a success toast', async () => {
			mocks.claimCollateral.mockResolvedValue({ hash: '0xtx' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useClaimCollateralMutation(WALLET, SIGNER)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(LISTING_ID);
			});

			expect(mocks.claimCollateral).toHaveBeenCalledWith(
				LISTING_ID,
				WALLET,
				SIGNER
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.keyRentals.all(),
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Collateral claimed',
				undefined,
				'0xtx',
				expect.stringContaining('/tx/0xtx')
			);
		});

		it('shows an error toast when claiming collateral fails', async () => {
			mocks.claimCollateral.mockRejectedValue(
				new Error('grace period active')
			);

			const { result } = renderHookWithProviders(() =>
				useClaimCollateralMutation(WALLET, null)
			);

			await act(async () => {
				await expect(
					result.current.mutateAsync(LISTING_ID)
				).rejects.toThrow('grace period active');
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
		});
	});
});
