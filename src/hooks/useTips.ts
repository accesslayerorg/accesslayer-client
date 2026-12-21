// src/hooks/useTips.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { tipsService, type SendTipVariables } from '@/services/tips.service';
import showToast from '@/utils/toast.util';

export function useTipsLeaderboard(creatorId: string) {
	return useQuery({
		queryKey: queryKeys.tips.leaderboard(creatorId),
		queryFn: () => tipsService.getTipsLeaderboard(creatorId),
		enabled: !!creatorId,
	});
}

export function useRecentTips(creatorId: string) {
	return useQuery({
		queryKey: queryKeys.tips.recent(creatorId),
		queryFn: () => tipsService.getRecentTips(creatorId),
		enabled: !!creatorId,
	});
}

export function useSendTip(creatorId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ['send-tip', creatorId],
		mutationFn: (variables: SendTipVariables) =>
			tipsService.sendTip(creatorId, variables),
		onMutate: async () => {
			await queryClient.cancelQueries({
				queryKey: queryKeys.tips.leaderboard(creatorId),
			});
			await queryClient.cancelQueries({
				queryKey: queryKeys.tips.recent(creatorId),
			});
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tips.leaderboard(creatorId),
			});
			queryClient.invalidateQueries({
				queryKey: queryKeys.tips.recent(creatorId),
			});
			showToast.success('Tip sent successfully');
		},
		onError: error => {
			showToast.error(
				error instanceof Error ? error.message : 'Failed to send tip'
			);
		},
	});
}
