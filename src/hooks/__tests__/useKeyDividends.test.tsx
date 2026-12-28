import { createDeferred, renderHookWithProviders } from '@/test';
import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	getDeclareDividendErrorMessage,
	useAllKeyHolders,
	useDeclareDividendMutation,
} from '@/hooks/useKeyDividends';
import { ApiError } from '@/services/api.service';
import { keyDividendService } from '@/services/keyDividend.service';
import { queryKeys } from '@/lib/queryKeys';
import type { KeyHolderEntry } from '@/services/course.service';
import type { DeclareDividendResult } from '@/types/keyDividend';
import { WALLET_ERROR_COPY } from '@/utils/errorHandling.utils';

const mocks = vi.hoisted(() => ({
	getHoldersPage: vi.fn(),
	declareDividend: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	toastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/course.service', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/course.service')>();
	return {
		...actual,
		courseService: {
			...actual.courseService,
			getHoldersPage: mocks.getHoldersPage,
		},
	};
});

vi.mock('@/services/keyDividend.service', () => ({
	keyDividendService: {
		declareDividend: mocks.declareDividend,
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

const KEY_ID = 'key-1';
const WALLET = 'GCREATORWALLETADDRESS000000000000000000000000000000000000';

function holder(id: string, keyCount: number): KeyHolderEntry {
	return {
		id,
		displayName: `Holder ${id}`,
		walletAddress: `GWALLET${id}`,
		keyCount,
	};
}

const RESULT: DeclareDividendResult = {
	success: true,
	dividendId: 'div-123',
	transactionHash: 'tx-declare-1',
	hash: 'tx-declare-1',
	explorerUrl: 'https://stellar.expert/explorer/testnet/tx/tx-declare-1',
	record: {
		dividendId: 'div-123',
		keyId: KEY_ID,
		totalAmount: 250,
		token: 'XLM',
		holderCount: 12,
		createdAt: 1_700_000_000_000,
		transactionHash: 'tx-declare-1',
	},
};

describe('useKeyDividends (#1657)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('useDeclareDividendMutation', () => {
		it('submits total_amount and token and shows the transaction toast with the dividend id', async () => {
			mocks.declareDividend.mockResolvedValueOnce(RESULT);

			const { result } = renderHookWithProviders(() =>
				useDeclareDividendMutation(KEY_ID, WALLET)
			);

			await act(async () => {
				result.current.mutate({ total_amount: 250, token: 'XLM' });
			});

			await waitFor(() => {
				expect(result.current.isSuccess).toBe(true);
			});

			expect(keyDividendService.declareDividend).toHaveBeenCalledWith(
				KEY_ID,
				{
					total_amount: 250,
					token: 'XLM',
					wallet: WALLET,
				}
			);
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'Dividend declared',
				'Dividend ID: div-123',
				'tx-declare-1',
				RESULT.explorerUrl
			);
		});

		it('invalidates holder and creator revenue queries on success', async () => {
			mocks.declareDividend.mockResolvedValueOnce(RESULT);
			const { result, queryClient } = renderHookWithProviders(() =>
				useDeclareDividendMutation(KEY_ID, WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				result.current.mutate({ total_amount: 250, token: 'XLM' });
			});

			await waitFor(() => {
				expect(invalidateSpy).toHaveBeenCalledWith({
					queryKey: queryKeys.creators.holders(KEY_ID),
				});
				expect(invalidateSpy).toHaveBeenCalledWith({
					queryKey: queryKeys.creatorRevenue.summary(KEY_ID),
				});
			});
		});

		it('surfaces an API error through the toast', async () => {
			mocks.declareDividend.mockRejectedValueOnce(
				new ApiError('Insufficient balance', 400)
			);

			const { result } = renderHookWithProviders(() =>
				useDeclareDividendMutation(KEY_ID, WALLET)
			);

			await act(async () => {
				result.current.mutate({ total_amount: 250, token: 'XLM' });
			});

			await waitFor(() => {
				expect(result.current.isError).toBe(true);
			});

			expect(mocks.toastError).toHaveBeenCalledWith('Insufficient balance');
		});
	});

	describe('getDeclareDividendErrorMessage', () => {
		it('maps network errors to a retry message', () => {
			expect(
				getDeclareDividendErrorMessage(new ApiError('offline', 0))
			).toBe('Network error. Check your connection and try again.');
		});

		it('hides raw server messages behind a generic fallback', () => {
			expect(
				getDeclareDividendErrorMessage(new ApiError('stack trace', 500))
			).toBe('The server ran into a problem. Please try again shortly.');
		});

		it('keeps client error messages from the API', () => {
			expect(
				getDeclareDividendErrorMessage(new ApiError('Key not found', 404))
			).toBe('Key not found');
		});

		it('keeps a validation error message (for example a missing dividend_id)', () => {
			expect(
				getDeclareDividendErrorMessage(
					new Error('The server did not return a dividend_id.')
				)
			).toBe('The server did not return a dividend_id.');
		});

		it('falls back to the wallet error copy for unknown errors', () => {
			expect(getDeclareDividendErrorMessage('weird')).toBe(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
		});
	});

	describe('useAllKeyHolders', () => {
		it('loads every holder page while enabled', async () => {
			mocks.getHoldersPage
				.mockResolvedValueOnce({
					holders: [holder('1', 10), holder('2', 5)],
					nextCursor: 'cursor-2',
				})
				.mockResolvedValueOnce({
					holders: [holder('3', 1)],
					nextCursor: null,
				});

			const { result } = renderHookWithProviders(() =>
				useAllKeyHolders(KEY_ID, true)
			);

			await waitFor(() => {
				expect(result.current.holders).toHaveLength(3);
				expect(result.current.isLoading).toBe(false);
			});

			expect(mocks.getHoldersPage).toHaveBeenCalledTimes(2);
			expect(result.current.isError).toBe(false);
		});

		it('does not page through holders while disabled', async () => {
			mocks.getHoldersPage.mockResolvedValue({
				holders: [holder('1', 10)],
				nextCursor: null,
			});

			const { result } = renderHookWithProviders(() =>
				useAllKeyHolders(KEY_ID, false)
			);

			await new Promise(resolve => setTimeout(resolve, 10));
			expect(mocks.getHoldersPage).not.toHaveBeenCalled();
			expect(result.current.holders).toEqual([]);
		});

		it('reports an error when a holder page fails and retries on demand', async () => {
			const deferred = createDeferred<{
				holders: KeyHolderEntry[];
				nextCursor: string | null;
			}>();
			mocks.getHoldersPage.mockReturnValueOnce(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useAllKeyHolders(KEY_ID, true)
			);

			await act(async () => {
				deferred.reject(new Error('boom'));
			});

			await waitFor(() => {
				expect(result.current.isError).toBe(true);
			});

			mocks.getHoldersPage.mockResolvedValueOnce({
				holders: [holder('1', 10)],
				nextCursor: null,
			});

			act(() => {
				result.current.retry();
			});

			await waitFor(() => {
				expect(result.current.isError).toBe(false);
				expect(result.current.holders).toHaveLength(1);
			});
		});
	});
});
