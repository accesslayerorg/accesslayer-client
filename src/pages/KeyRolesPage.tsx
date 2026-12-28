import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useCreatorDetail } from '@/hooks/useCreators';
import { CreatorDashboardSkeleton } from '@/components/common/CreatorSkeleton';
import KeyRolesPanel from '@/components/creator/KeyRolesPanel';

export default function KeyRolesPage() {
	const { id = '' } = useParams<{ id: string }>();
	const { data: creator, isLoading } = useCreatorDetail(id);

	if (isLoading) {
		return <CreatorDashboardSkeleton />;
	}

	return (
		<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
			<div className="mx-auto max-w-5xl space-y-8">
				<div>
					<Link
						to={`/creator/${encodeURIComponent(id)}/dashboard`}
						className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-white/60 hover:text-white"
						data-testid="back-to-creator-dashboard"
					>
						<ArrowLeft className="h-4 w-4" />
						Back to creator dashboard
					</Link>
					<h1 className="font-grotesque text-3xl font-black tracking-tight">
						{creator?.title ? `${creator.title} · ` : ''}Key ACL Roles
					</h1>
					<p className="mt-2 text-sm text-white/50">
						Manage Moderator, Distributor, and Analyst access for this
						key.
					</p>
				</div>

				<KeyRolesPanel
					keyId={id}
					creatorWallet={creator?.instructorId ?? null}
					keyTitle={creator?.title}
				/>
			</div>
		</main>
	);
}
