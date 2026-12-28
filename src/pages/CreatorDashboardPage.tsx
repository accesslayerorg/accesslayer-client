import { lazy, Suspense, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { useAccount } from 'wagmi';
import { useCreatorDetail } from '@/hooks/useCreators';
import {
	useCreatorDashboardTabs,
	useScrollToHashSection,
} from '@/hooks/useCreatorDashboardTabs';
import { CreatorDashboardSkeleton } from '@/components/common/CreatorSkeleton';
import { ProfileTabPillGroup } from '@/components/common/ProfileTabPill';
import { isOwnWallet } from '@/utils/isOwnWallet';
import { CREATOR_DASHBOARD_TABS } from '@/components/creatorDashboard/dashboardConstants';
import DashboardHeader from '@/components/creatorDashboard/DashboardHeader';
import DashboardOnboarding from '@/components/creatorDashboard/DashboardOnboarding';
import OverviewSection from '@/components/creatorDashboard/OverviewSection';
import SettingsSection from '@/components/creatorDashboard/SettingsSection';
import KeyRolesPanel from '@/components/creator/KeyRolesPanel';

// Heavier tabs load on demand (#1611).
const RevenueSection = lazy(
	() => import('@/components/creatorDashboard/RevenueSection')
);
const GovernanceSection = lazy(
	() => import('@/components/creatorDashboard/GovernanceSection')
);
const MergeSection = lazy(
	() => import('@/components/creatorDashboard/MergeSection')
);
const SnapshotsSection = lazy(
	() => import('@/components/creatorDashboard/SnapshotsSection')
);

function DashboardShell({ children }: { children: ReactNode }) {
	return (
		<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
			{children}
		</main>
	);
}

function SectionFallback() {
	return (
		<div
			role="status"
			aria-label="Loading section"
			className="h-40 animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.02]"
		/>
	);
}

/**
 * Creator dashboard (#1611). The page only loads the key, resolves the
 * active tab and composes the sections in
 * `src/components/creatorDashboard/`.
 */
export default function CreatorDashboardPage() {
	const { id = '' } = useParams<{ id: string }>();
	const { address } = useAccount();
	const { data: creator, isLoading, isError } = useCreatorDetail(id);
	const { activeTab, setTab } = useCreatorDashboardTabs();

	useScrollToHashSection(activeTab, !isLoading && Boolean(creator));

	if (isLoading) {
		return (
			<DashboardShell>
				<div className="mx-auto max-w-5xl">
					<CreatorDashboardSkeleton />
				</div>
			</DashboardShell>
		);
	}

	if (isError || !creator) {
		return (
			<DashboardShell>
				<div className="mx-auto max-w-5xl">
					<h1 className="font-grotesque text-3xl font-black">
						Creator dashboard
					</h1>
					<p
						className="mt-4 text-white/60"
						data-testid="creator-dashboard-error"
					>
						We couldn&apos;t load this creator&apos;s dashboard. Try again
						shortly.
					</p>
				</div>
			</DashboardShell>
		);
	}

	// Creator-only panels are shown to the wallet the key is registered to (#960).
	const isKeyCreator = isOwnWallet(address, creator.instructorId);
	const sectionProps = { keyId: id, creator, address, isKeyCreator };

	return (
		<DashboardShell>
			<div className="mx-auto max-w-5xl space-y-8">
				<DashboardHeader {...sectionProps} />

				{isKeyCreator && <DashboardOnboarding {...sectionProps} />}


				<ProfileTabPillGroup
					tabs={[...CREATOR_DASHBOARD_TABS]}
					activeTab={activeTab}
					onTabChange={setTab}
				/>

				{activeTab === 'overview' && <OverviewSection {...sectionProps} />}
				{activeTab === 'settings' && <SettingsSection {...sectionProps} />}
				{activeTab === 'roles' && (
					<div
						className="space-y-8"
						id="profile-panel-roles"
						role="tabpanel"
						aria-labelledby="profile-tab-roles"
						data-testid="dashboard-roles-panel"
					>
						<KeyRolesPanel
							keyId={id}
							creatorWallet={creator.instructorId}
							keyTitle={creator.title}
						/>
					</div>
				)}

				<Suspense fallback={<SectionFallback />}>
					{activeTab === 'revenue' && <RevenueSection {...sectionProps} />}
					{activeTab === 'snapshots' && (
						<SnapshotsSection {...sectionProps} />
					)}
					{activeTab === 'governance' && (
						<GovernanceSection {...sectionProps} />
					)}
					{activeTab === 'merge' && <MergeSection {...sectionProps} />}
				</Suspense>
			</div>
		</DashboardShell>
	);
}
