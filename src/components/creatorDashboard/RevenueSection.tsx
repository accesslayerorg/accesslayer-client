import CreatorRevenuePanel from '@/components/common/CreatorRevenuePanel';
import DistributeRevenuePanel from '@/components/common/DistributeRevenuePanel';
import DeclareDividendPanel from '@/components/creator/DeclareDividendPanel';
import type { DashboardSectionProps } from './types';

/** Revenue tab (#1611). Lazy-loaded by the dashboard page. */
export default function RevenueSection({
	keyId: id,
	address,
	isKeyCreator,
}: Omit<DashboardSectionProps, 'creator'>) {
	return (
		<div
			className="space-y-8"
			id="profile-panel-revenue"
			role="tabpanel"
			aria-labelledby="profile-tab-revenue"
			data-testid="dashboard-revenue-panel"
		>
			<CreatorRevenuePanel creatorId={id} wallet={address} />

			{/* Revenue distribution to key holders — creator wallets only */}
			{isKeyCreator && (
				<div id="distribute-revenue-section">
					<DistributeRevenuePanel creatorId={id} wallet={address} />
				</div>
			)}

			{/* Dividend declaration with holder preview (#1657) — creator wallets only */}
			{isKeyCreator && (
				<div id="declare-dividend-section">
					<DeclareDividendPanel keyId={id} wallet={address} />
				</div>
			)}
		</div>
	);
}
