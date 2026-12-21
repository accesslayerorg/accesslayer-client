import { useParams } from 'react-router';
import { useState } from 'react';
import { useCreatorDetail } from '@/hooks/useCreators';
import CreatorBreadcrumb from '@/components/common/CreatorBreadcrumb';
import CreatorProfileHeader from '@/components/common/CreatorProfileHeader';
import CreatorProfileInfoGrid from '@/components/common/CreatorProfileInfoGrid';
import CreatorActivityFeed from '@/components/common/CreatorActivityFeed';
import TipsTab from '@/components/common/TipsTab';
import SocialFeedTab from '@/components/common/SocialFeedTab';
import { CreatorProfileHeaderSkeleton } from '@/components/common/CreatorSkeleton';
import { bpsToPercent } from '@/utils/numberFormat.utils';
import { resolveCreatorKeyPriceStroops } from '@/utils/keyPriceDisplay.utils';
import CreatorPageErrorBoundary from '@/components/common/CreatorPageErrorBoundary';
import { ApiError } from '@/services/api.service';
import { useNavigationTiming } from '@/hooks/useNavigationTiming';
import { ProfileTabPillGroup } from '@/components/common/ProfileTabPill';
import { Activity, Sparkles, Users } from 'lucide-react';

type ProfileTabValue = 'activity' | 'tips' | 'social';

const PROFILE_TABS: { value: ProfileTabValue; label: string; icon: React.ReactNode }[] = [
	{ value: 'activity', label: 'Activity', icon: <Activity className="size-3.5" aria-hidden="true" /> },
	{ value: 'tips', label: 'Tips', icon: <Sparkles className="size-3.5" aria-hidden="true" /> },
	{ value: 'social', label: 'Social Feed', icon: <Users className="size-3.5" aria-hidden="true" /> },
];

function CreatorDetailPageContent() {
	const { id } = useParams<{ id: string }>();
	const { data: creator, isLoading, error } = useCreatorDetail(id || '');
	const [activeTab, setActiveTab] = useState<ProfileTabValue>('activity');
	useNavigationTiming('creator_profile');

	if (isLoading) {
		return (
			<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
				<div className="mx-auto max-w-7xl space-y-6">
					<CreatorProfileHeaderSkeleton />
				</div>
			</main>
		);
	}

	if (error) {
		throw error;
	}

	if (!creator) {
		throw new ApiError('Creator not found', 404);
	}

	const feeItems = [
		{
			label: 'Creator fee',
			value: bpsToPercent(creator.creatorFeeBps),
			helperText: 'Fee paid directly to the creator on each trade.',
		},
		{
			label: 'Protocol fee',
			value: bpsToPercent(creator.protocolFeeBps),
			helperText: 'Fee paid to the platform for protocol maintenance.',
		},
	];

	return (
		<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
			<div className="mx-auto max-w-7xl space-y-8">
				<CreatorBreadcrumb
					parentLabel="Marketplace"
					parentHref="/"
					currentLabel={`${creator.title} Profile`}
				/>
				<CreatorProfileHeader
					name={creator.title}
					handle={creator.socialHandle || creator.instructorId}
					creatorId={creator.id}
					isVerified={creator.isVerified}
					avatarUrl={creator.thumbnail}
					bio={creator.description}
					priceStroops={resolveCreatorKeyPriceStroops(creator)}
				/>
				<div className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8">
					<h2 className="font-grotesque text-xl font-black tracking-tight text-white mb-6">
						Fee Structure
					</h2>
					<CreatorProfileInfoGrid items={feeItems} />
				</div>
				<nav
					role="tablist"
					aria-label="Profile sections"
					className="mt-8 flex flex-wrap items-center gap-2"
				>
					<ProfileTabPillGroup
						tabs={PROFILE_TABS}
						activeTab={activeTab}
						onTabChange={(value: string) =>
							setActiveTab(value as ProfileTabValue)
						}
						enableHashRouting
					/>
				</nav>
				{activeTab === 'activity' && (
					<div className="mt-6 rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8">
						<h2 className="font-grotesque text-xl font-black tracking-tight text-white mb-6">
							Activity
						</h2>
						<CreatorActivityFeed creatorId={creator.id} />
					</div>
				)}
				{activeTab === 'tips' && (
					<TipsTab creatorId={creator.id} creatorName={creator.title} />
				)}
				{activeTab === 'social' && (
					<SocialFeedTab creatorId={creator.id} creatorName={creator.title} />
				)}
			</div>
		</main>
	);
}

export default function CreatorDetailPage() {
	return (
		<CreatorPageErrorBoundary>
			<CreatorDetailPageContent />
		</CreatorPageErrorBoundary>
	);
}
