import KeyHolderSnapshotHistoryPanel from '@/components/creator/KeyHolderSnapshotHistoryPanel';
import type { DashboardSectionProps } from './types';

/** Snapshots tab (#1611). Lazy-loaded by the dashboard page. */
export default function SnapshotsSection({
	keyId: id,
	isKeyCreator,
}: Pick<DashboardSectionProps, 'keyId' | 'isKeyCreator'>) {
	return (
		<div
			id="profile-panel-snapshots"
			role="tabpanel"
			aria-labelledby="profile-tab-snapshots"
			data-testid="dashboard-snapshots-panel"
		>
			<KeyHolderSnapshotHistoryPanel
				keyId={id}
				canTakeSnapshot={isKeyCreator}
			/>
		</div>
	);
}
