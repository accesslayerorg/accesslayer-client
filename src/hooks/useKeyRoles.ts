import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import {
	fetchKeyRoles,
	keyRolesService,
	type GrantKeyRoleInput,
	type KeyRoleHolder,
	type RevokeKeyRoleInput,
} from '@/services/keyRoles.service';
import { isOwnWallet } from '@/utils/isOwnWallet';
import showToast from '@/utils/toast.util';

export interface UseKeyRolesOptions {
	keyId: string;
	creatorWallet?: string | null;
	enabled?: boolean;
}

export function useKeyRoles({
	keyId,
	creatorWallet = null,
	enabled = true,
}: UseKeyRolesOptions) {
	const queryClient = useQueryClient();
	const queryKey = queryKeys.creators.roles(keyId);

	const rolesQuery = useQuery<KeyRoleHolder[]>({
		queryKey,
		queryFn: () => fetchKeyRoles(keyId),
		enabled: enabled && Boolean(keyId),
	});

	const grantMutation = useMutation({
		mutationFn: (input: GrantKeyRoleInput) =>
			keyRolesService.grantKeyRole(keyId, input),
		onSuccess: (created, input) => {
			queryClient.setQueryData<KeyRoleHolder[]>(queryKey, (old = []) => {
				const filtered = old.filter(
					item =>
						!(
							item.wallet.toLowerCase() ===
								input.wallet.trim().toLowerCase() &&
							item.role === input.role
						)
				);
				return [created, ...filtered];
			});
			void queryClient.invalidateQueries({ queryKey });
			showToast.success(
				`Granted ${input.role} role to ${input.wallet.trim()}`
			);
		},
		onError: error => {
			showToast.error(
				error instanceof Error ? error.message : 'Failed to grant role'
			);
		},
	});

	const revokeMutation = useMutation({
		mutationFn: async (input: RevokeKeyRoleInput) => {
			if (
				input.role === 'CREATOR' ||
				isOwnWallet(input.wallet, creatorWallet)
			) {
				throw new Error(
					"Creator's own wallet cannot be revoked from the creator role."
				);
			}
			await keyRolesService.revokeKeyRole(keyId, input);
			return input;
		},
		onSuccess: input => {
			queryClient.setQueryData<KeyRoleHolder[]>(queryKey, (old = []) =>
				old.filter(
					item =>
						!(
							item.wallet.toLowerCase() ===
								input.wallet.trim().toLowerCase() &&
							item.role === input.role
						)
				)
			);
			void queryClient.invalidateQueries({ queryKey });
			showToast.success(
				`Revoked ${input.role} role from ${input.wallet.trim()}`
			);
		},
		onError: error => {
			showToast.error(
				error instanceof Error ? error.message : 'Failed to revoke role'
			);
		},
	});

	return {
		roles: rolesQuery.data ?? [],
		isLoading: rolesQuery.isLoading,
		isError: rolesQuery.isError,
		error: rolesQuery.error,
		refetch: rolesQuery.refetch,
		grantRole: grantMutation.mutateAsync,
		isGranting: grantMutation.isPending,
		revokeRole: revokeMutation.mutateAsync,
		isRevoking: revokeMutation.isPending,
	};
}

export default useKeyRoles;
