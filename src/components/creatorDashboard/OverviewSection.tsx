import { usePerformanceBond } from '@/hooks/usePerformanceBond';
import { useTopUpPerformanceBondMutation } from '@/hooks/useCreatorContractActions';
import PerformanceBondCard from '@/components/creator/PerformanceBondCard';
import BondStatusPanel from '@/components/creator/BondStatusPanel';
import { GraduatedCurveMilestoneChart } from '@/components/common/GraduatedCurveMilestoneChart';
import KeyFeeHistoryChart from '@/components/common/KeyFeeHistoryChart';
import CreatorAnnouncementsPanel from '@/components/common/CreatorAnnouncementsPanel';
import CreatorEventsPanel from '@/components/events/CreatorEventsPanel';
import CreatorBroadcastsPanel from '@/components/broadcasts/CreatorBroadcastsPanel';
import {
	formatDisplayKeyPrice,
	resolveCreatorKeyPriceStroops,
} from '@/utils/keyPriceDisplay.utils';
import { formatNumber } from '@/utils/numberFormat.utils';
import { getSimulatedActionState } from '@/utils/demoMode.utils';
import DashboardCard from './DashboardCard';
import { DASHBOARD_CARD_CLASS } from './dashboardConstants';
import type { DashboardSectionProps } from './types';

function OverviewStat({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
				{label}
			</dt>

			<dd className="mt-1 font-jakarta font-bold">{value}</dd>
		</div>
	);
}

/** Overview tab: key stats, performance bond, fees, announcements, events (#1611). */
export default function OverviewSection({
	keyId: id,
	creator,
	isKeyCreator,
}: Omit<DashboardSectionProps, 'address'>) {
	const {
		data: performanceBond,
		isLoading: isPerformanceBondLoading,
		isError: isPerformanceBondError,
		refetch: refetchPerformanceBond,
	} = usePerformanceBond(isKeyCreator ? id : undefined);
	const topUpPerformanceBond = useTopUpPerformanceBondMutation(id);

	return (
		<>
			<div className="space-y-8">
				<section
					className={DASHBOARD_CARD_CLASS}
					id="profile-panel-overview"
					role="tabpanel"
					aria-labelledby="profile-tab-overview"
					data-testid="dashboard-overview-panel"
				>
					<h2 className="mb-4 font-grotesque text-xl font-black tracking-tight">
						Overview
					</h2>

					<dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<OverviewStat
							label="Current price"
							value={formatDisplayKeyPrice(
								resolveCreatorKeyPriceStroops(creator)
							)}
						/>
						<OverviewStat
							label="Key supply"
							value={formatNumber(creator.creatorShareSupply ?? 100)}
						/>
						<OverviewStat label="Category" value={creator.category} />
					</dl>
				</section>

				{isKeyCreator && (
					<PerformanceBondCard
						bond={performanceBond}
						isLoading={isPerformanceBondLoading}
						isError={isPerformanceBondError}
						isTopUpPending={topUpPerformanceBond.isPending}
						onRetry={() => void refetchPerformanceBond()}
						onTopUp={async amountXlm => {
							await topUpPerformanceBond.mutateAsync(amountXlm);
						}}
						topUpUnavailableReason={
							getSimulatedActionState('performance-bonds').blockedReason
						}
					/>
				)}

				{isKeyCreator && <BondStatusPanel keyId={id} />}

				<GraduatedCurveMilestoneChart
					keyId={id}
					currentSupply={creator.creatorShareSupply ?? 100}
				/>
			</div>

			<KeyFeeHistoryChart keyId={id} />

			<DashboardCard
				title="Announcements"
				description="Post updates to your key holders."
				id="dashboard-announcements-section"
				headingId="dashboard-announcements-heading"
				testId="dashboard-announcements-section"
			>
				<CreatorAnnouncementsPanel creatorId={id} />
			</DashboardCard>

			<DashboardCard
				title="Holder events"
				description="Create redeemable passes and manage your active events."
				id="dashboard-events-section"
				headingId="dashboard-events-heading"
				testId="dashboard-events-section"
			>
				<CreatorEventsPanel creatorId={id} />
			</DashboardCard>

			{isKeyCreator && (
				<DashboardCard
					title="Email broadcasts"
					description="Email holders who opted in to hear from you."
					id="dashboard-broadcasts-section"
					headingId="dashboard-broadcasts-heading"
					testId="dashboard-broadcasts-section"
				>
					<CreatorBroadcastsPanel keyId={id} keyName={creator.title} />
				</DashboardCard>
			)}
		</>
	);
}
