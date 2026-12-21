import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import { useRecentTips, useSendTipMutation } from '@/hooks/useTips';
import { queryKeys } from '@/lib/queryKeys';
import type { Tip } from '@/types/tip.types';
import { WALLET_ERROR_COPY } from '@/utils/errorHandling.utils';

const mocks = vi.hoisted(() => ({
	getRecentTips: vi.fn(),
	uploadTipMessage: vi.fn(),
	recordTip: vi.fn(),
	sendTip: vi.fn(),
	submitCreatorContractCall: vi.fn(),
	showTipSentToast: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/tip.service', () => ({
	tipService: {
		getRecentTips: mocks.getRecentTips,
		uploadTipMessage: mocks.uploadTipMessage,
		recordTip: mocks.recordTip,
	},
}));

vi.mock('@/services/creatorKeysContract.service', () => ({
	creatorKeysContractService: {
		send_tip: mocks.sendTip,
	},
}));

vi.mock('@/hooks/useCreatorContractActions', () => ({
	submitCreatorContractCall: mocks.submitCreatorContractCall,
}));

vi.mock('@/utils/tipToast', () => ({
	showTipSentToast: mocks.showTipSentToast,
	default: mocks.showTipSentToast,
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: mocks.toastError,
		message: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: vi.fn(),
	},
}));

const CREATOR_ID = 'creator-1';
const TIPPER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

const TIP: Tip = {
	id: 'tip-seed',
	creatorId: CREATOR_ID,
	tipper: TIPPER,
	amount: 10,
	fee: 0.2,
	netAmount: 9.8,
	message: 'Seeded tip',
	messageHash: 'bafyseed',
	timestamp: 1_700_000_000_000,
	txHash: 'tx-seed',
};

describe('tips hooks (#1568)', () => {
	beforeEach(() => {
		mocks.getRecentTips.mockReset();
		mocks.uploadTipMessage.mockReset();
		mocks.recordTip.mockReset();
		mocks.sendTip.mockReset();
		mocks.submitCreatorContractCall.mockReset();
		mocks.showTipSentToast.mockReset();
		mocks.toastError.mockReset();
	});

	describe('useRecentTips', () => {
		it('loads recent tips for a creator under the creator tips query key', async () => {
			mocks.getRecentTips.mockResolvedValue([TIP]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useRecentTips(CREATOR_ID)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));

			expect(mocks.getRecentTips).toHaveBeenCalledWith(CREATOR_ID);
			expect(result.current.data).toEqual([TIP]);
			expect(
				queryClient.getQueryData(queryKeys.creators.tips(CREATOR_ID))
			).toEqual([TIP]);
		});

		it('stays idle without a creator id and surfaces query failures', async () => {
			const idle = renderHookWithProviders(() => useRecentTips(''));
			expect(idle.result.current.fetchStatus).toBe('idle');
			expect(mocks.getRecentTips).not.toHaveBeenCalled();

			mocks.getRecentTips.mockRejectedValue(new Error('tips unavailable'));
			const { result } = renderHookWithProviders(() =>
				useRecentTips(CREATOR_ID)
			);

			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(result.current.error).toBeInstanceOf(Error);
		});
	});

	describe('useSendTipMutation', () => {
		it('pins the message, submits the tip, updates the cache and fires the toast', async () => {
			mocks.uploadTipMessage.mockResolvedValue('bafy-message');
			mocks.sendTip.mockResolvedValue({ hash: 'tx-hash-1' });
			mocks.submitCreatorContractCall.mockResolvedValue({ success: true });
			mocks.recordTip.mockImplementation((tip: Tip) => [tip]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useSendTipMutation(CREATOR_ID, {
					creatorName: 'Alice',
					tipper: TIPPER,
				})
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			let newTip: Tip | undefined;
			await act(async () => {
				newTip = await result.current.mutateAsync({
					amount: 50,
					message: '  Great work  ',
				});
			});

			expect(mocks.uploadTipMessage).toHaveBeenCalledWith('Great work');
			expect(mocks.sendTip).toHaveBeenCalledWith({
				creatorId: CREATOR_ID,
				amount: 50,
				messageHash: 'bafy-message',
			});
			expect(mocks.submitCreatorContractCall).toHaveBeenCalledWith(
				'send_tip',
				{
					creatorId: CREATOR_ID,
					amount: 50,
					messageHash: 'bafy-message',
				}
			);
			expect(mocks.recordTip).toHaveBeenCalledWith(
				expect.objectContaining({
					creatorId: CREATOR_ID,
					tipper: TIPPER,
					amount: 50,
					fee: 1,
					netAmount: 49,
					message: 'Great work',
					messageHash: 'bafy-message',
					txHash: 'tx-hash-1',
				})
			);
			expect(newTip).toMatchObject({
				creatorId: CREATOR_ID,
				tipper: TIPPER,
				amount: 50,
				fee: 1,
				netAmount: 49,
				message: 'Great work',
				messageHash: 'bafy-message',
				txHash: 'tx-hash-1',
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.creators.tips(CREATOR_ID),
			});
			expect(mocks.showTipSentToast).toHaveBeenCalledWith({
				tipper: TIPPER,
				creatorName: 'Alice',
				amount: 50,
				netAmount: 49,
				fee: 1,
				message: 'Great work',
				txHash: 'tx-hash-1',
			});
		});

		it('skips IPFS upload and uses fallbacks when no message or metadata is supplied', async () => {
			mocks.sendTip.mockResolvedValue({});
			mocks.submitCreatorContractCall.mockResolvedValue({ success: true });
			mocks.recordTip.mockImplementation((tip: Tip) => [tip]);

			const { result } = renderHookWithProviders(() =>
				useSendTipMutation(CREATOR_ID)
			);

			let newTip: Tip | undefined;
			await act(async () => {
				newTip = await result.current.mutateAsync({ amount: 10 });
			});

			expect(mocks.uploadTipMessage).not.toHaveBeenCalled();
			expect(mocks.sendTip).toHaveBeenCalledWith({
				creatorId: CREATOR_ID,
				amount: 10,
				messageHash: undefined,
			});
			expect(newTip?.tipper).toBe('Anonymous');
			expect(newTip?.message).toBeUndefined();
			expect(newTip?.txHash).toMatch(/^tx_/);
			expect(mocks.showTipSentToast).toHaveBeenCalledWith(
				expect.objectContaining({
					tipper: 'Anonymous',
					creatorName: 'Creator',
				})
			);
		});

		it('maps a contract failure to an error toast without recording the tip', async () => {
			mocks.sendTip.mockRejectedValue(new Error('User rejected signature'));

			const { result, queryClient } = renderHookWithProviders(() =>
				useSendTipMutation(CREATOR_ID, { creatorName: 'Alice' })
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(
					result.current.mutateAsync({ amount: 20 })
				).rejects.toThrow('User rejected signature');
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_REJECTED
			);
			expect(mocks.recordTip).not.toHaveBeenCalled();
			expect(mocks.showTipSentToast).not.toHaveBeenCalled();
			expect(invalidateSpy).not.toHaveBeenCalled();
		});

		it('blocks duplicate submissions while a tip is pending', async () => {
			const deferred = createDeferred<{ hash?: string }>();
			mocks.sendTip.mockReturnValue(deferred.promise);
			mocks.uploadTipMessage.mockResolvedValue('');
			mocks.submitCreatorContractCall.mockResolvedValue({ success: true });
			mocks.recordTip.mockImplementation((tip: Tip) => [tip]);

			const { result } = renderHookWithProviders(() =>
				useSendTipMutation(CREATOR_ID)
			);

			act(() => {
				result.current.mutate({ amount: 5 });
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate({ amount: 5 });
			});
			expect(mocks.sendTip).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({ hash: 'tx-final' });
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
			expect(mocks.recordTip).toHaveBeenCalledTimes(1);
		});
	});
});
