import LaunchPenaltyPanel from '@/components/common/LaunchPenaltyPanel';
import BuyCooldownPanel from '@/components/common/BuyCooldownPanel';
import MaxBuyQuantityPanel from '@/components/common/MaxBuyQuantityPanel';
import ContentGatePanel from '@/components/common/ContentGatePanel';
import GraduatedCurvePanel from '@/components/common/GraduatedCurvePanel';
import DeprecateKeyPanel from '@/components/common/DeprecateKeyPanel';
import {
	useConfigureGraduatedCurveMutation,
	useDeprecateKeyMutation,
	useSetBuyCooldownMutation,
	useSetLaunchPenaltyMutation,
	useSetMaxBuyQuantityMutation,
} from '@/hooks/useCreatorContractActions';
import DashboardCard from './DashboardCard';
import type { DashboardSectionProps } from './types';

/**
 * Settings: trading limits, content gate, curve and deprecation (#1611).
 */
export default function SettingsTradingSections({
	keyId: id,
	creator,
	address,
}: Omit<DashboardSectionProps, 'isKeyCreator'>) {
	const setLaunchPenalty = useSetLaunchPenaltyMutation(id);
	const setBuyCooldown = useSetBuyCooldownMutation(id);
	const setMaxBuyQuantity = useSetMaxBuyQuantityMutation(id);
	const configureGraduatedCurve = useConfigureGraduatedCurveMutation(id);
	const deprecateKey = useDeprecateKeyMutation(id);

	return (
		<>
			<DashboardCard
				title="Launch Penalty"
				description="Charge early sellers a percentage fee during the first 7 days after key creation."
				testId="launch-penalty-section"
			>
				<LaunchPenaltyPanel
					launchPenaltyBps={creator.launchPenaltyBps}
					isSubmitting={setLaunchPenalty.isPending}
					onSubmit={penaltyBps => setLaunchPenalty.mutate(penaltyBps)}
				/>
			</DashboardCard>

			<DashboardCard
				title="Buy Cooldown"
				description="Set a delay in minutes between consecutive buys from the same wallet."
				testId="buy-cooldown-section"
			>
				<BuyCooldownPanel
					buyCooldownLedgers={creator.buyCooldownLedgers}
					isSubmitting={setBuyCooldown.isPending}
					onSubmit={cooldownLedgers =>
						setBuyCooldown.mutate(cooldownLedgers)
					}
				/>
			</DashboardCard>

			<DashboardCard
				title="Max Buy Per Transaction"
				description="Limit how many keys a wallet can buy in a single transaction."
				testId="max-buy-quantity-section"
			>
				<MaxBuyQuantityPanel
					maxBuyQuantity={creator.maxBuyQuantity}
					isSubmitting={setMaxBuyQuantity.isPending}
					onSubmit={value => setMaxBuyQuantity.mutate(value)}
				/>
			</DashboardCard>

			<DashboardCard
				title="Content Gate"
				description="Choose who can view the gated content attached to this key."
				testId="content-gate-section"
			>
				<ContentGatePanel creatorId={id} wallet={address} />
			</DashboardCard>

			<DashboardCard
				title="Graduated Curve"
				description="Configure up to five supply milestones and the exponent applied to each tier."
				id="graduated-curve-section"
				testId="graduated-curve-section"
			>
				<GraduatedCurvePanel
					isSubmitting={configureGraduatedCurve.isPending}
					onSubmit={milestones =>
						configureGraduatedCurve.mutate(milestones)
					}
				/>
			</DashboardCard>

			<DashboardCard
				title="Deprecate Key"
				description="Initiate a key wind-down by setting a buyback price and escrowing the required XLM."
				testId="deprecate-key-section"
			>
				<DeprecateKeyPanel
					creatorId={id}
					circulatingSupply={creator.creatorShareSupply ?? 100}
					isDeprecated={creator.deprecated}
					isSubmitting={deprecateKey.isPending}
					onSubmit={params => deprecateKey.mutate(params)}
				/>
			</DashboardCard>
		</>
	);
}
