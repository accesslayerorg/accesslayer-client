import MultiSigAdminPanel from '@/components/admin/MultiSigAdminPanel';
import TimelockQueuePanel from '@/components/admin/TimelockQueuePanel';
import OracleAccessPanel from '@/components/admin/OracleAccessPanel';
import AclWhitelistPanel from '@/components/admin/AclWhitelistPanel';
import UpgradeProxyPanel from '@/components/admin/UpgradeProxyPanel';
import TreasuryPanel from '@/components/admin/TreasuryPanel';
import TreasuryManagementDashboard from '@/components/admin/TreasuryManagementDashboard';
import { Link } from 'react-router';
import FeeChangeAdminPanel from '@/components/admin/FeeChangeAdminPanel';
import { useNavigationTiming } from '@/hooks/useNavigationTiming';
import { useStellarWallet } from '@/hooks/useStellarWallet';
import { isAdminWallet } from '@/utils/adminAccess';
import SectionErrorBoundary from '@/components/common/SectionErrorBoundary';

export default function AdminDashboardPage() {
	useNavigationTiming('admin-dashboard');
	const { address, isConnected } = useStellarWallet();
	const isAdmin = isConnected && isAdminWallet(address);

	if (isConnected && !isAdmin) {
		return (
			<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
				<div className="mx-auto max-w-5xl space-y-8">
					<header>
						<h1 className="font-grotesque text-3xl font-black tracking-tight">
							Admin dashboard
						</h1>
						<p className="mt-2 text-sm text-white/50">
							Manage protocol integrations and access control.
						</p>
					</header>
					<div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-10 text-center">
						<h2 className="font-grotesque text-xl font-bold text-white">
							Access denied
						</h2>
						<p className="mt-2 text-sm text-white/60">
							Your connected wallet is not in the protocol signer set and
							cannot view or approve multi-sig actions.
						</p>
					</div>
				</div>
			</main>
		);
	}

	return (
		<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
			<div className="mx-auto max-w-5xl space-y-8">
				<header className="flex flex-wrap items-start justify-between gap-4">
					<div>
						<h1 className="font-grotesque text-3xl font-black tracking-tight">
							Admin dashboard
						</h1>
						<p className="mt-2 text-sm text-white/50">
							Manage protocol integrations and access control.
						</p>
					</div>
					{isAdmin && (
						<div className="flex flex-wrap items-center gap-3">
							<Link
								to="/admin/audit"
								className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
							>
								View audit log
							</Link>
							<Link
								to="/admin/flagged-trades"
								className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
							>
								Review flagged trades
							</Link>
						</div>
					)}
				</header>

				{isAdmin && (
					<>
						<SectionErrorBoundary sectionName="treasury">
							<TreasuryPanel adminAddress={address ?? ''} />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="treasury management">
							<TreasuryManagementDashboard
								adminAddress={address ?? ''}
							/>
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="integration ACL">
							<AclWhitelistPanel />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="oracle access">
							<OracleAccessPanel />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="timelock queue">
							<TimelockQueuePanel isAdmin={isAdmin} />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="fee changes">
							<FeeChangeAdminPanel />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="multi-signature administration">
							<MultiSigAdminPanel isAdmin={isAdmin} />
						</SectionErrorBoundary>
						<SectionErrorBoundary sectionName="proxy upgrades">
							<UpgradeProxyPanel isAdmin={isAdmin} />
						</SectionErrorBoundary>
					</>
				)}
				{!isConnected && (
					<div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-white/50">
						Please connect your admin wallet to view this page.
					</div>
				)}
			</div>
		</main>
	);
}
