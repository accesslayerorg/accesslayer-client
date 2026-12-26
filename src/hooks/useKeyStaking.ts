import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { keyStakingService } from '@/services/keyStaking.service';
import showToast from '@/utils/toast.util';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';

const POLL_INTERVAL_MS = 30_000;

/**
 * Key staking panel data for a creator key profile (#1593).
 *
 * Fetches pool-level rate + total staked, and when a wallet is connected
 * also fetches the wallet's staked amount, accrued rewards, and cooldown
 * state. Both queries poll every 30 s while the component is mounted.
 */
export function useKeyStaking(keyId: string, wallet: string | undefined) {
	const queryClient = useQueryClient();
	const walletEnabled = Boolean(keyId && wallet);

	const poolQuery = useQuery({
		queryKey: queryKeys.keyStaking.pool(keyId),
		queryFn: () => keyStakingService.getPool(keyId),
		enabled: Boolean(keyId),
		staleTime: 20_000,
		refetchInterval: POLL_INTERVAL_MS,
	});

	const positionQuery = useQuery({
		queryKey: queryKeys.keyStaking.position(keyId, wallet ?? ''),
		queryFn: () => keyStakingService.getPosition(keyId, wallet!),
		enabled: walletEnabled,
		staleTime: 20_000,
		refetchInterval: POLL_INTERVAL_MS,
	});

	const stakeMutation = useMutation({
		mutationFn: (amount: number) =>
			keyStakingService.stake(keyId, wallet!, amount),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.keyStaking.pool(keyId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.keyStaking.position(keyId, wallet ?? ''),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.wallet.holdings(wallet ?? ''),
			});
			showToast.success('Keys staked successfully');
		},
		onError: (error: unknown) => {
			showToast.error(getSignatureErrorMessage(error));
		},
	});

	const unstakeMutation = useMutation({
		mutationFn: (amount: number) =>
			keyStakingService.unstake(keyId, wallet!, amount),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.keyStaking.pool(keyId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.keyStaking.position(keyId, wallet ?? ''),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.wallet.holdings(wallet ?? ''),
			});
			showToast.success('Unstake submitted');
		},
		onError: (error: unknown) => {
			showToast.error(getSignatureErrorMessage(error));
		},
	});

	const claimMutation = useMutation({
		mutationFn: () => keyStakingService.claimRewards(keyId, wallet!),
		onSuccess: result => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.keyStaking.position(keyId, wallet ?? ''),
			});
			showToast.success(
				`Claimed ${result.rewardsClaimed.toFixed(2)} XLM in staking rewards`
			);
		},
		onError: (error: unknown) => {
			showToast.error(getSignatureErrorMessage(error));
		},
	});

	const pool = poolQuery.data ?? null;
	const position = positionQuery.data ?? null;

	return {
		// Pool
		currentRate: pool?.currentRate ?? null,
		totalStaked: pool?.totalStaked ?? null,
		cooldownSeconds: pool?.cooldownSeconds ?? 0,
		isPoolLoading: poolQuery.isLoading,
		isPoolError: poolQuery.isError,
		// Position
		stakedAmount: position?.stakedAmount ?? 0,
		accruedRewards: position?.accruedRewards ?? 0,
		cooldownEndsAt: position?.cooldownEndsAt ?? null,
		isPositionLoading: positionQuery.isLoading,
		// Actions
		stake: (amount: number) => stakeMutation.mutate(amount),
		unstake: (amount: number) => unstakeMutation.mutate(amount),
		claimRewards: () => claimMutation.mutate(),
		isStaking: stakeMutation.isPending,
		isUnstaking: unstakeMutation.isPending,
		isClaiming: claimMutation.isPending,
	};
}
