import KeyMergePanel from '@/components/creator/KeyMergePanel';
import { useCreatorPrices } from '@/hooks/useCreatorPrices';
import { resolveCreatorKeyHolderCount } from '@/utils/creatorProfile.utils';
import DashboardCard from './DashboardCard';
import type { DashboardSectionProps } from './types';

/** Merge Keys tab (#1611). Lazy-loaded by the dashboard page. */
export default function MergeSection({
	keyId: id,
	creator,
	address,
	isKeyCreator,
}: DashboardSectionProps) {
	const { data: allCreators = [] } = useCreatorPrices();

	return (
		<div
			className="space-y-8"
			id="profile-panel-merge"
			role="tabpanel"
			aria-labelledby="profile-tab-merge"
			data-testid="dashboard-merge-panel"
		>
			<DashboardCard
				title="Merge Keys"
				description="Merge this key with another key you own, configure the merge ratio, and track holder balance migration."
				testId="key-merge-section"
			>
				{isKeyCreator ? (
					<KeyMergePanel
						keyId={id}
						currentKeyName={creator.title || creator.name}
						currentKeySupply={creator.creatorShareSupply ?? 100}
						currentKeyHolderCount={resolveCreatorKeyHolderCount(creator)}
						walletAddress={address}
						knownKeys={allCreators}
					/>
				) : (
					<p
						className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/55"
						data-testid="key-merge-creator-only"
					>
						Only the wallet that owns this key can initiate a merge.
					</p>
				)}
			</DashboardCard>
		</div>
	);
}
