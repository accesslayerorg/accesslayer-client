import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, SearchX, Share2 } from 'lucide-react';
import CreatorPublicProfileHeader from '@/components/common/CreatorPublicProfileHeader';
import CreatorProfileStatRow from '@/components/common/CreatorProfileStatRow';
import PageMeta from '@/components/common/PageMeta';
import DeployedCreatorKeyCard from '@/components/common/DeployedCreatorKeyCard';
import FollowButton from '@/components/common/FollowButton';
import {
	CreatorGridSkeleton,
	CreatorProfileHeaderSkeleton,
} from '@/components/common/CreatorSkeleton';
import { useCreatorPublicProfile } from '@/hooks/useCreatorPublicProfile';
import { useCreatorFollows } from '@/hooks/useCreatorFollows';
import { ApiError } from '@/services/api.service';
import { cn } from '@/lib/utils';
import type { CreatorPublicProfile } from '@/types/creatorProfile';
import { formatMemberSince } from '@/utils/creatorProfile.utils';
import { formatDisplayKeyPrice } from '@/utils/keyPriceDisplay.utils';
import { formatCompactNumber } from '@/utils/numberFormat.utils';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import showToast from '@/utils/toast.util';
import { useAccount } from 'wagmi';
import { QrCode } from 'lucide-react';
import ShareQrModal from '@/components/common/ShareQrModal';
import { buildCreatorProfileReferralLink } from '@/utils/referral.utils';
import {
	buildCanonicalUrl,
	buildCreatorShareImageUrl,
} from '@/utils/seo.utils';

const SHARE_COPIED_RESET_MS = 2000;

/** Builds the canonical public profile URL for an address (#1120). */
function buildProfileShareUrl(address: string): string {
	return `${window.location.origin}/creator/${encodeURIComponent(address)}/profile`;
}

/**
 * Reader-facing stats rendered above the deployed keys grid (#1054, #1120).
 */
function buildStatItems(profile: CreatorPublicProfile) {
	return [
		{
			label: 'Total Holders',
			value: formatCompactNumber(profile.stats.totalHolders),
		},
		{
			label: 'Total Volume',
			value: formatDisplayKeyPrice(profile.stats.totalVolumeStroops),
		},
		{
			label: 'Keys Issued',
			value: formatCompactNumber(profile.stats.keyCount),
		},
		{
			label: 'Avg Market Cap',
			value: formatDisplayKeyPrice(profile.stats.avgMarketCapStroops),
		},
	];
}

/** 404 state for an address that has deployed no keys. */
function CreatorProfileNotFound({ address }: { address: string }) {
	return (
		<main
			data-testid="creator-profile-not-found"
			className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#06111f] px-6 py-16 text-center text-white"
		>
			<div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-amber-400">
				<SearchX className="size-7" aria-hidden="true" />
			</div>
			<h1 className="font-grotesque text-3xl font-black tracking-tight">
				Creator not found
			</h1>
			<p className="max-w-md font-jakarta text-sm text-white/65">
				We couldn&apos;t find a creator profile for{' '}
				<span className="font-mono text-white/80">
					{address || 'that address'}
				</span>
				. The address may be incorrect or the creator may not have deployed
				any keys yet.
			</p>
			<Link
				to="/creators"
				className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
			>
				<ArrowLeft className="size-4" aria-hidden="true" />
				Browse creators
			</Link>
		</main>
	);
}

function CreatorPublicProfilePageContent() {
	const { address = '' } = useParams<{ address: string }>();
	const { data: profile, isLoading, error } = useCreatorPublicProfile(address);

	const profileHandle = profile?.keys[0]?.handle || address;
	const canonicalUrl = buildCanonicalUrl(
		`/creator/${encodeURIComponent(address)}/profile`
	);
	const shareImage = buildCreatorShareImageUrl(profileHandle);
	const pageMeta = profile ? (
		<PageMeta
			title={`${profile.displayName} — Creator Profile | AccessLayer`}
			description={
				profile.bio ||
				`Explore ${profile.displayName}'s creator keys, activity, and community on AccessLayer.`
			}
			image={shareImage}
			canonicalUrl={canonicalUrl}
			structuredData={{
				'@context': 'https://schema.org',
				'@type': 'Person',
				name: profile.displayName,
				description: profile.bio || undefined,
				url: canonicalUrl,
				image: shareImage,
				identifier: profile.address,
				sameAs: profile.socialLinks.map(link => link.url),
			}}
		/>
	) : (
		<PageMeta />
	);

	const isFollowing = useCreatorFollows(state => state.isFollowing(address));
	const follow = useCreatorFollows(state => state.follow);
	const unfollow = useCreatorFollows(state => state.unfollow);

	const [isShareCopied, setIsShareCopied] = useState(false);
	const [qrOpen, setQrOpen] = useState(false);
	const { address: walletAddress } = useAccount();

	/** Copies the canonical profile URL to the clipboard (#1120). */
	const handleShareProfile = async () => {
		try {
			await copyTextToClipboard(buildProfileShareUrl(address));
			setIsShareCopied(true);
			showToast.success('Profile link copied to clipboard', {
				duration: SHARE_COPIED_RESET_MS,
			});
			window.setTimeout(
				() => setIsShareCopied(false),
				SHARE_COPIED_RESET_MS
			);
		} catch {
			showToast.error(
				'Could not copy the profile link. Please copy it manually.'
			);
		}
	};

	if (isLoading) {
		return (
			<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
				{pageMeta}
				<div className="mx-auto max-w-7xl space-y-8">
					<CreatorProfileHeaderSkeleton />
					<CreatorGridSkeleton count={3} />
				</div>
			</main>
		);
	}

	if (error || !profile) {
		const isNotFound =
			!profile || (error instanceof ApiError && error.status === 404);
		if (isNotFound) {
			return (
				<>
					{pageMeta}
					<CreatorProfileNotFound address={address} />
				</>
			);
		}
		throw error;
	}

	const statItems = buildStatItems(profile);
	const memberSince = formatMemberSince(profile.joinedAt);

	return (
		<main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
			{pageMeta}
			<div className="mx-auto max-w-7xl space-y-8">
				<nav aria-label="Breadcrumb" className="text-xs text-white/50">
					<Link to="/creators" className="hover:text-amber-300">
						Creators
					</Link>
					<span className="mx-2 text-white/25" aria-hidden="true">
						/
					</span>
					<span className="text-white/70">{profile.displayName}</span>
				</nav>

				<CreatorPublicProfileHeader
					displayName={profile.displayName}
					handle={profile.keys[0]?.handle ?? address}
					creatorId={address}
					avatarUrl={profile.avatarUrl}
					isVerified={profile.isVerified}
					memberSince={memberSince}
					bio={profile.bio}
					keyCount={profile.stats.keyCount}
					socialLinks={profile.socialLinks}
					actions={
						<>
							<button
								type="button"
								onClick={() => {
									void handleShareProfile();
								}}
								data-testid="creator-profile-share-button"
								aria-label="Copy link to this creator profile"
								className={cn(
									'h-11 inline-flex items-center gap-2 rounded-xl border px-5 font-bold transition-colors',
									'border-white/15 bg-white/[0.04] text-white/85 hover:border-amber-400/50 hover:text-amber-300',
									isShareCopied &&
										'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
								)}
							>
								<Share2 className="size-4" aria-hidden="true" />
								{isShareCopied ? 'Copied!' : 'Share'}
							</button>
							<FollowButton
								creatorAddress={address}
								isFollowing={isFollowing}
								onFollow={async target => {
									follow(target);
								}}
								onUnfollow={async target => {
									unfollow(target);
								}}
								className={cn(
									'h-11 rounded-xl border px-5 font-bold',
									!isFollowing &&
										'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300'
								)}
							/>
							<button
								type="button"
								onClick={() => setQrOpen(true)}
								data-testid="creator-profile-qr-button"
								aria-label="QR code"
								className="h-11 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 font-bold text-white/85 transition-colors hover:border-amber-400/50 hover:text-amber-300"
							>
								<QrCode className="size-4" aria-hidden="true" />
								QR code
							</button>
						</>
					}
				/>

				{/* Platform stats aggregated across every key the creator deployed. */}
				<section aria-label="Creator stats">
					<CreatorProfileStatRow items={statItems} />
				</section>

				{/* Deployed keys grid: status, price and invest CTA per key. */}
				<section
					aria-labelledby="creator-deployed-keys-heading"
					className="space-y-4"
				>
					<div>
						<h2
							id="creator-deployed-keys-heading"
							className="font-grotesque text-xl font-black tracking-tight text-white"
						>
							Deployed Keys
						</h2>
						<p className="mt-1 text-sm text-white/60">
							Every key this creator has deployed, with its current
							status and price.
						</p>
					</div>

					{profile.keys.length === 0 ? (
						<p
							data-testid="creator-deployed-keys-empty"
							className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-sm text-white/50"
						>
							This creator has not deployed any keys yet.
						</p>
					) : (
						<div
							data-testid="creator-deployed-keys-grid"
							className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
						>
							{profile.keys.map(keySummary => (
								<DeployedCreatorKeyCard
									key={keySummary.id}
									keySummary={keySummary}
								/>
							))}
						</div>
					)}
				</section>

				<ShareQrModal
					open={qrOpen}
					onOpenChange={setQrOpen}
					url={buildCreatorProfileReferralLink({
						handle: profile.keys[0]?.handle ?? address,
						wallet: walletAddress,
					})}
					handle={profile.keys[0]?.handle ?? address}
				/>
			</div>
		</main>
	);
}

/**
 * Public creator profile (#1054).
 *
 * Shows a creator's header, aggregated platform stats, every key they have
 * deployed with a status + invest CTA, their published social links and a
 * follow button whose preference persists in localStorage. Unknown creator
 * addresses render a dedicated 404 state.
 */
export default function CreatorPublicProfilePage() {
	return <CreatorPublicProfilePageContent />;
}
