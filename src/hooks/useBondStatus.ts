import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { keyBondStatusService } from '@/services/keyBondStatus.service';

export function useBondStatus(keyId: string | undefined) {
	return useQuery({
		queryKey: queryKeys.creators.bondStatus(keyId ?? ''),
		queryFn: () => keyBondStatusService.getBondStatus(keyId!),
		enabled: Boolean(keyId),
		retry: false,
	});
}
