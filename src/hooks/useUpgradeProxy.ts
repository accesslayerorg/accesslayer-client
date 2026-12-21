import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { isEndpointUnavailable } from '@/utils/endpointAvailability.utils';
import {
	adminService,
	type UpgradeHistoryEvent,
	type UpgradeProxyStatus,
} from '@/services/admin.service';
import showToast from '@/utils/toast.util';

function errorMessage(error: unknown): string {
	return error instanceof Error
		? error.message
		: 'The upgrade proxy action could not be completed.';
}

export const UNAVAILABLE_RECHECK_MS = 60_000;

const retryUnlessUnavailable = (failureCount: number, error: unknown) =>
	!isEndpointUnavailable(error) && failureCount < 2;

export function useUpgradeProxy(
	isAdmin: boolean,
	connected?: boolean
) {
	const queryClient = useQueryClient();
	const enabled = isAdmin && Boolean(connected);

	const status = useQuery({
		queryKey: queryKeys.admin.upgradeProxyStatus(),
		queryFn: () => adminService.getUpgradeProxyStatus(),
		enabled,
		retry: retryUnlessUnavailable,
		// Switch the panel on without a reload once the endpoint starts answering.
		refetchInterval: query =>
			isEndpointUnavailable(query.state.error)
				? UNAVAILABLE_RECHECK_MS
				: false,
	});

	const pendingUpgrade = useQuery({
		queryKey: queryKeys.admin.upgradeProxyPending(),
		queryFn: () => adminService.getPendingUpgrade(),
		// Only ask once the status endpoint has answered.
		enabled: enabled && status.isSuccess,
		retry: retryUnlessUnavailable,
	});

	const history = useQuery({
		queryKey: queryKeys.admin.upgradeProxyHistory(),
		queryFn: () => adminService.getUpgradeHistory(),
		// Only ask once the status endpoint has answered.
		enabled: enabled && status.isSuccess,
		retry: retryUnlessUnavailable,
	});

	const executeUpgrade = useMutation({
		mutationKey: ['admin', 'proxy', 'execute'],
		mutationFn: ({
			signature,
			signer,
		}: {
			signature: string;
			signer: string;
		}) => adminService.executeUpgrade(signature, signer),
		onSuccess: result => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.admin.upgradeProxyPending(),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.admin.upgradeProxyStatus(),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.admin.upgradeProxyHistory(),
			});
			if (result) {
				queryClient.setQueryData<UpgradeHistoryEvent[]>(
					queryKeys.admin.upgradeProxyHistory(),
					items => [result, ...(items ?? [])]
				);
			}
			showToast.success('Upgrade executed');
		},
		onError: (error: unknown) => {
			showToast.error(errorMessage(error));
		},
	});

	const toggleFreeze = useMutation({
		mutationKey: ['admin', 'proxy', 'freeze'],
		mutationFn: ({
			isFrozen,
			signature,
			signer,
		}: {
			isFrozen: boolean;
			signature: string;
			signer: string;
		}) => adminService.toggleEmergencyFreeze(isFrozen, signature, signer),
		onSuccess: result => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.admin.upgradeProxyStatus(),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.admin.upgradeProxyHistory(),
			});
			queryClient.setQueryData<UpgradeProxyStatus | undefined>(
				queryKeys.admin.upgradeProxyStatus(),
				result
			);
			showToast.success(
				result?.isFrozen
					? 'Emergency freeze enabled'
					: 'Emergency freeze disabled'
			);
		},
		onError: (error: unknown) => {
			showToast.error(errorMessage(error));
		},
	});

	return {
		status,
		pendingUpgrade,
		history,
		executeUpgrade,
		toggleFreeze,
		enabled,
	};
}
