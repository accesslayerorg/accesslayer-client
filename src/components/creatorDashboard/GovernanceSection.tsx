import QuorumSettingsPanel from '@/components/common/QuorumSettingsPanel';
import CurveMigrationPanel from '@/components/common/CurveMigrationPanel';
import {
	useExecuteCurveMigrationMutation,
	useSetQuorumBpsMutation,
} from '@/hooks/useCreatorContractActions';
import { useCurveMigrations } from '@/hooks/useCurveMigrations';
import DashboardCard from './DashboardCard';
import type { DashboardSectionProps } from './types';

/** Governance tab (#1611). Lazy-loaded by the dashboard page. */
export default function GovernanceSection({
	keyId: id,
	creator,
	isKeyCreator,
}: Omit<DashboardSectionProps, 'address'>) {
	const setQuorumBps = useSetQuorumBpsMutation(id);
	// Curve migrations change the pricing every holder buys at, so the panel is
	// creator-only: the query stays disabled and nothing is rendered for anyone
	// but the key's creator.
	const {
		data: curveMigrations = [],
		isLoading: isCurveMigrationsLoading,
		isError: isCurveMigrationsError,
	} = useCurveMigrations(isKeyCreator ? id : undefined);
	const executeCurveMigration = useExecuteCurveMigrationMutation(id);

	return (
		<div
			className="space-y-8"
			id="profile-panel-governance"
			role="tabpanel"
			aria-labelledby="profile-tab-governance"
			data-testid="dashboard-governance-panel"
		>
			<DashboardCard
				title="Quorum Settings"
				description="Set the minimum percentage of holders that must participate in a vote for a proposal to pass."
				testId="quorum-settings-section"
			>
				<QuorumSettingsPanel
					quorumBps={creator.quorumBps}
					isSubmitting={setQuorumBps.isPending}
					onSubmit={quorumBps => setQuorumBps.mutate(quorumBps)}
				/>
			</DashboardCard>

			{/* Curve migration management — creator wallets only */}
			{isKeyCreator && (
				<DashboardCard
					title="Curve Migrations"
					description="Review pending bonding-curve changes, follow the timelock and holder vote, then execute a migration once both conditions are met."
					testId="curve-migration-section"
				>
					<CurveMigrationPanel
						migrations={curveMigrations}
						isLoading={isCurveMigrationsLoading}
						isError={isCurveMigrationsError}
						executingMigrationId={
							executeCurveMigration.isPending
								? (executeCurveMigration.variables ?? null)
								: null
						}
						onExecute={migrationId =>
							executeCurveMigration.mutate(migrationId)
						}
					/>
				</DashboardCard>
			)}
		</div>
	);
}
