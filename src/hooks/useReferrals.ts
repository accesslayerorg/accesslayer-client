import {
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import {
	fetchReferredWalletsPage,
	referralService,
} from '@/services/referral.service';
import showToast from '@/utils/toast.util';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import { assertSimulatedActionAllowed } from '@/utils/demoMode.utils';
import {
	aggregateReferralEarnings,
	buildReferralLink,
	type ReferralEarnings,
} from '@/utils/referral.utils';
import {
	createSimulatedTransactionHash,
	requireTransactionHash,
} from '@/utils/onChainMutation.utils';

/**
 * Referral programme summary for a wallet (#963).
 *
 * Also returns the derived earnings figures the dashboard renders and the
 * wallet's shareable referral link. Disabled until a wallet is connected.
 */
export function useReferralSummary(wallet: string | undefined) {
	const query = useQuery({
		queryKey: queryKeys.referrals.summary(wallet ?? ''),
		queryFn: () => referralService.getReferralSummary(wallet!),
		enabled: Boolean(wallet),
		staleTime: 15_000,
		retry: false,
	});

	const earnings: ReferralEarnings = aggregateReferralEarnings(query.data);

	return {
		...query,
		earnings,
		/** Shareable referral link, empty until a wallet is connected. */
		referralLink: buildReferralLink({ wallet: wallet ?? '' }),
	};
}

/**
 * Cursor-paginated list of wallets referred by a given wallet (#963).
 *
 * Each entry carries the join date and first-trade status, so the dashboard
 * can show which referrals have actually converted into an earning reward.
 */
export function useReferredWallets(wallet: string | undefined) {
	return useInfiniteQuery({
		queryKey: queryKeys.referrals.wallets(wallet ?? ''),
		queryFn: ({ pageParam }) =>
			fetchReferredWalletsPage(
				wallet!,
				pageParam as string | null | undefined
			),
		initialPageParam: null as string | null,
		getNextPageParam: lastPage => lastPage.nextCursor ?? undefined,
		enabled: Boolean(wallet),
	});
}

async function submitReferralClaim(wallet: string, amountXlm: number) {
	// In production this signs and submits the referral reward `claim` call
	// with the wallet and amount. No contract wiring exists yet, so only
	// simulate it in demo mode (#1559).
	assertSimulatedActionAllowed('referral-rewards');
	void wallet;
	void amountXlm;
	return requireTransactionHash({
		success: true as const,
		hash: createSimulatedTransactionHash(),
	});
}

/**
 * Claims the wallet's pending referral rewards (#963).
 *
 * Invalidates the whole `referrals` family on success so the earnings tracker
 * and the referred-wallets list both reflect the withdrawal.
 */
export function useClaimReferralRewardsMutation(wallet: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ['referral', 'claim_rewards', wallet],
		mutationFn: (amountXlm: number) =>
			submitReferralClaim(wallet, amountXlm),
		onError: error => {
			showToast.error(getSignatureErrorMessage(error));
		},
		onSuccess: result => {
			referralService.invalidateReferralSummary(wallet);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.referrals.all(),
			});
			showToast.transactionSuccess(
				'Referral rewards claimed',
				undefined,
				result.hash,
				result.explorerUrl
			);
		},
	});
}

export function useReferrals(address?: string) {
	return useQuery({
		queryKey: queryKeys.wallet.referrals(address ?? ''),
		queryFn: () => referralService.getWalletReferrals(address ?? ''),
		enabled: Boolean(address),
	});
}

export function useClaimReferralRewards(address?: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ['referrals', address, 'claim'],
		mutationFn: (transaction?: unknown) =>
			referralService.claimReferralRewards(address ?? '', transaction),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.wallet.referrals(address ?? ''),
			});
		},
	});
}
