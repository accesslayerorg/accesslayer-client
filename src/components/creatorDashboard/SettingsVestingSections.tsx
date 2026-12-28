import VestingSchedulePanel from '@/components/common/VestingSchedulePanel';
import VestingSchedulesViewer from '@/components/creator/VestingSchedulesViewer';
import { useClaimVestedTokensMutation } from '@/hooks/useCreatorContractActions';
import { useKeyVesting, useKeyVestingClaims } from '@/hooks/useKeyVesting';
import { useCreatorVestingViewer } from '@/hooks/useCreatorVestingViewer';
import DashboardCard from './DashboardCard';
import type { DashboardSectionProps } from './types';

/**
 * Settings: creator allocation vesting (#960) and the multi-key vesting
 * viewer (#1117). Only rendered for the key's creator (#1611).
 */
export default function SettingsVestingSections({
	keyId: id,
	creator,
	address,
}: Omit<DashboardSectionProps, 'isKeyCreator'>) {
	const {
		data: vestingData,
		vesting,
		isLoading: isVestingLoading,
		isError: isVestingError,
	} = useKeyVesting(id, address);
	const { data: vestingClaims = [] } = useKeyVestingClaims(id, address);
	const claimVestedTokens = useClaimVestedTokensMutation(id, address ?? '');
	const { keyIds, keyNames } = useCreatorVestingViewer(
		id,
		creator.title,
		address
	);

	return (
		<>
			<DashboardCard
				title="Vesting Schedule"
				description="Track the creator allocation reserved for your wallet, and claim the tokens that have vested."
				testId="vesting-section"
			>
				<VestingSchedulePanel
					schedule={vesting}
					cliffAt={vestingData?.cliffAt}
					endAt={vestingData?.endAt}
					claims={vestingClaims}
					isLoading={isVestingLoading}
					isError={isVestingError}
					isClaiming={claimVestedTokens.isPending}
					onClaim={() => claimVestedTokens.mutate(vesting.claimableAmount)}
				/>
			</DashboardCard>

			<DashboardCard
				title="Vesting Schedules"
				description="Every vesting allocation registered to this wallet across your keys, with claimable amounts and the next unlock countdown."
				testId="vesting-schedules-viewer-section"
			>
				<VestingSchedulesViewer
					wallet={address ?? ''}
					keyIds={keyIds}
					keyNames={keyNames}
				/>
			</DashboardCard>
		</>
	);
}
