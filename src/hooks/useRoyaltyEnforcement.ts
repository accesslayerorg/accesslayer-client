import { useQuery } from '@tanstack/react-query';
import {
	royaltyService,
	type ApprovedMarketplace,
	type RoyaltyEnforcementStatus,
} from '@/services/royalty.service';

export interface RoyaltyEnforcement extends RoyaltyEnforcementStatus {
	approvedMarketplaces: ApprovedMarketplace[];
}

/**
 * Fetches royalty enforcement status for a creator key.
 *
 * Used to show the enforcement badge, restrict direct wallet transfers,
 * and warn when a recipient is not an approved marketplace.
 */
export function useRoyaltyEnforcement(keyId: string | undefined) {
	return useQuery<RoyaltyEnforcement>({
		queryKey: ['keys', keyId ?? '', 'royalty-enforcement'],
		queryFn: async () => {
			const [status, approvedMarketplaces] = await Promise.all([
				royaltyService.getRoyaltyEnforcement(keyId ?? ''),
				royaltyService.getApprovedMarketplaces(),
			]);
			return { ...status, approvedMarketplaces };
		},
		enabled: Boolean(keyId),
		staleTime: 30_000,
		retry: false,
	});
}

export default useRoyaltyEnforcement;
