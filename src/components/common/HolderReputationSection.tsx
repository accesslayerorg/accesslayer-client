import { useMemo, useState } from 'react';
import makeBlockie from 'ethereum-blockies-base64';
import { Award, Scale, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Skeleton from '@/components/ui/skeleton';
import Img from '@/components/common/Img';
import { RatingHistorySparkline } from '@/components/common/RatingHistorySparkline';
import { HolderRatingModal } from '@/components/common/HolderRatingModal';
import {
	useHolderReputation,
	useSubmitHolderRatingMutation,
} from '@/hooks/useHolderReputation';
import {
	HOLDER_REPUTATION_MAX_SCORE,
	formatHolderScore,
	formatRatingWeight,
	getHolderReputationTier,
	getStarFillFractions,
	isEligibleHolderToRate,
	scoreToStarRating,
	truncateWalletAddress,
	type HolderReputationTier,
	type KeyHolderReputation,
} from '@/utils/holderReputation.utils';
import { formatAbsoluteDateTime, formatRelativeTime } from '@/utils/time.utils';
import { cn } from '@/lib/utils';

const TIER_STYLES: Record<
	HolderReputationTier,
	{ label: string; textClass: string; badgeClass: string }
> = {
	excellent: {
		label: 'Excellent',
		textClass: 'text-emerald-300',
		badgeClass: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
	},
	good: {
		label: 'Good',
		textClass: 'text-amber-300',
		badgeClass: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
	},
	fair: {
		label: 'Fair',
		textClass: 'text-orange-300',
		badgeClass: 'border-orange-400/30 bg-orange-400/10 text-orange-300',
	},
	poor: {
		label: 'Needs Review',
		textClass: 'text-rose-300',
		badgeClass: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
	},
};

function safeMakeBlockie(address: string): string | null {
	try {
		return makeBlockie(address);
	} catch {
		return null;
	}
}

export interface HolderReputationStarVisualProps {
	score: number;
	className?: string;
}

/**
 * 5-star visual proportionally filled to reflect a 0–100 weighted reputation score.
 */
export function HolderReputationStarVisual({
	score,
	className,
}: HolderReputationStarVisualProps) {
	const fills = getStarFillFractions(score);
	const starValue = scoreToStarRating(score);

	return (
		<div
			className={cn('inline-flex items-center gap-1', className)}
			role="img"
			aria-label={`${starValue.toFixed(1)} out of 5 stars (${formatHolderScore(score)} out of ${HOLDER_REPUTATION_MAX_SCORE})`}
			data-testid="holder-reputation-stars"
			data-star-rating={starValue.toFixed(2)}
		>
			{fills.map((fill, index) => (
				<span
					key={index}
					className="relative inline-flex size-5 shrink-0"
					aria-hidden="true"
					data-testid={`holder-reputation-star-${index + 1}`}
					data-fill={fill}
				>
					<Star className="size-5 text-white/20" />
					{fill > 0 && (
						<span
							className="absolute inset-y-0 left-0 overflow-hidden"
							style={{ width: `${Math.round(fill * 100)}%` }}
							data-testid={`holder-reputation-star-fill-${index + 1}`}
						>
							<Star className="size-5 fill-amber-400 text-amber-400" />
						</span>
					)}
				</span>
			))}
		</div>
	);
}

interface WalletAvatarProps {
	walletAddress: string;
}

function WalletAvatar({ walletAddress }: WalletAvatarProps) {
	const blockieSrc = useMemo(
		() => safeMakeBlockie(walletAddress),
		[walletAddress]
	);

	if (blockieSrc) {
		return (
			<Img
				width={32}
				height={32}
				src={blockieSrc}
				alt={`${truncateWalletAddress(walletAddress)} avatar`}
				className="size-8 shrink-0 rounded-full border border-white/15 object-cover"
				style={{ imageRendering: 'pixelated' }}
				data-testid="recent-rating-avatar"
			/>
		);
	}

	return (
		<div
			role="img"
			aria-label={`${truncateWalletAddress(walletAddress)} avatar`}
			className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-amber-400/15 font-mono text-[10px] font-bold text-amber-300"
			data-testid="recent-rating-avatar"
		>
			{walletAddress.slice(0, 2).toUpperCase()}
		</div>
	);
}

export interface HolderReputationViewProps {
	reputation: KeyHolderReputation;
	creatorName?: string;
	walletAddress?: string | null;
	keyBalance: number;
	isSubmitting?: boolean;
	onSubmitRating: (input: {
		score: number;
		walletAddress: string;
		comment?: string;
	}) => Promise<void> | void;
	className?: string;
}

/**
 * Presentational view for the key holder reputation section (#1672):
 * - Weighted reputation score out of 100 with proportional 5-star visual
 * - Rating history sparkline for the last 20 rating submissions
 * - Recent Ratings list with wallet avatar, score, weight, and relative time ago
 * - Holder-gated Submit Rating button + modal (hidden when key balance <= 0)
 */
export function HolderReputationView({
	reputation,
	creatorName,
	walletAddress,
	keyBalance,
	isSubmitting = false,
	onSubmitRating,
	className,
}: HolderReputationViewProps) {
	const [modalOpen, setModalOpen] = useState(false);

	const canSubmitRating = isEligibleHolderToRate(walletAddress, keyBalance);
	const tier = getHolderReputationTier(reputation.weightedScore);
	const tierStyle = TIER_STYLES[tier];
	const starValue = scoreToStarRating(reputation.weightedScore);

	const existingUserRating = useMemo(() => {
		if (!walletAddress) return null;
		const normalized = walletAddress.toLowerCase();
		return (
			reputation.recentRatings.find(
				entry => entry.walletAddress.toLowerCase() === normalized
			) ?? null
		);
	}, [reputation.recentRatings, walletAddress]);

	const sortedRecentRatings = useMemo(
		() =>
			[...reputation.recentRatings].sort(
				(a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
			),
		[reputation.recentRatings]
	);

	return (
		<section
			className={cn(
				'rounded-2xl border border-white/10 bg-white/[0.03] p-5',
				className
			)}
			data-testid="holder-reputation-section"
		>
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
				<div className="flex items-center gap-2.5">
					<div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
						<Award className="size-4" aria-hidden="true" />
					</div>
					<div>
						<h3 className="font-grotesque text-base font-bold tracking-tight text-white">
							Holder Reputation Score
						</h3>
						<p className="text-xs text-white/50">
							Weighted by holder key balance · {reputation.totalRatings}{' '}
							{reputation.totalRatings === 1 ? 'rating' : 'ratings'}
						</p>
					</div>
				</div>

				{canSubmitRating && (
					<Button
						type="button"
						size="sm"
						onClick={() => setModalOpen(true)}
						data-testid="submit-holder-rating-button"
						className="bg-amber-400 font-bold text-slate-950 hover:bg-amber-300"
					>
						Submit Rating
					</Button>
				)}
			</div>

			<div className="mt-4 grid gap-4 md:grid-cols-2">
				<div
					className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.02] p-4"
					data-testid="holder-reputation-score-card"
				>
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-semibold uppercase tracking-wider text-white/50">
							Weighted Score
						</span>
						<span
							className={cn(
								'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
								tierStyle.badgeClass
							)}
							data-testid="holder-reputation-tier"
						>
							{tierStyle.label}
						</span>
					</div>

					<div className="my-3 flex items-baseline gap-1.5">
						<span
							className={cn(
								'font-jakarta text-4xl font-black tabular-nums',
								tierStyle.textClass
							)}
							data-testid="holder-reputation-score"
						>
							{formatHolderScore(reputation.weightedScore)}
						</span>
						<span className="text-sm font-semibold text-white/45">
							/ {HOLDER_REPUTATION_MAX_SCORE}
						</span>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<HolderReputationStarVisual score={reputation.weightedScore} />
						<span className="text-xs tabular-nums text-white/50">
							{starValue.toFixed(1)} / 5 stars
						</span>
					</div>
				</div>

				<RatingHistorySparkline history={reputation.history} />
			</div>

			<div className="mt-5" data-testid="recent-holder-ratings-container">
				<div className="mb-3 flex items-center justify-between">
					<h4 className="text-sm font-bold text-white">Recent Ratings</h4>
					<span className="text-xs text-white/45">
						Showing {sortedRecentRatings.length}{' '}
						{sortedRecentRatings.length === 1 ? 'entry' : 'entries'}
					</span>
				</div>

				{sortedRecentRatings.length === 0 ? (
					<p
						className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-white/50"
						data-testid="recent-holder-ratings-empty"
					>
						No holder ratings submitted yet.
					</p>
				) : (
					<ul
						className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.02]"
						data-testid="recent-holder-ratings-list"
					>
						{sortedRecentRatings.map(entry => {
							const entryTier = getHolderReputationTier(entry.score);
							const entryTierStyle = TIER_STYLES[entryTier];
							const relativeTime = formatRelativeTime(entry.createdAt);
							const absoluteTime = formatAbsoluteDateTime(entry.createdAt);

							return (
								<li
									key={entry.id}
									className="p-3.5"
									data-testid="recent-rating-item"
								>
									<div className="flex flex-wrap items-center justify-between gap-3">
										<div className="flex min-w-0 items-center gap-3">
											<WalletAvatar walletAddress={entry.walletAddress} />
											<div className="min-w-0">
												<p
													className="truncate font-mono text-xs font-semibold text-white/85"
													title={entry.walletAddress}
													data-testid="recent-rating-wallet"
												>
													{truncateWalletAddress(entry.walletAddress)}
												</p>
												<div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-white/50">
													<span
														className="inline-flex items-center gap-1 tabular-nums"
														data-testid="recent-rating-weight"
													>
														<Scale
															className="size-3 text-white/40"
															aria-hidden="true"
														/>
														Weight: {formatRatingWeight(entry.weight)}
													</span>
													<span aria-hidden="true">·</span>
													<time
														dateTime={entry.createdAt}
														title={absoluteTime ?? undefined}
														data-testid="recent-rating-time"
													>
														{relativeTime}
													</time>
												</div>
											</div>
										</div>

										<span
											className={cn(
												'shrink-0 rounded-full border px-2.5 py-0.5 font-jakarta text-xs font-bold tabular-nums',
												entryTierStyle.badgeClass
											)}
											data-testid="recent-rating-score"
										>
											{formatHolderScore(entry.score)} /{' '}
											{HOLDER_REPUTATION_MAX_SCORE}
										</span>
									</div>

									{entry.comment && (
										<p
											className="mt-2 pl-11 text-xs leading-relaxed text-white/70 break-words"
											data-testid="recent-rating-comment"
										>
											{entry.comment}
										</p>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</div>

			{canSubmitRating && walletAddress && (
				<HolderRatingModal
					open={modalOpen}
					onOpenChange={setModalOpen}
					walletAddress={walletAddress}
					creatorName={creatorName}
					initialScore={existingUserRating?.score ?? 50}
					initialComment={existingUserRating?.comment ?? ''}
					isSubmitting={isSubmitting}
					onSubmit={onSubmitRating}
				/>
			)}
		</section>
	);
}

export interface HolderReputationSectionProps {
	keyId: string;
	creatorName?: string;
	walletAddress?: string | null;
	keyBalance: number;
	className?: string;
}

/**
 * Data-connected Holder Reputation section for the key profile page (#1672).
 */
export function HolderReputationSection({
	keyId,
	creatorName,
	walletAddress,
	keyBalance,
	className,
}: HolderReputationSectionProps) {
	const { data, isLoading, isError } = useHolderReputation(keyId);
	const submitMutation = useSubmitHolderRatingMutation(keyId);

	if (isLoading) {
		return (
			<div
				className={cn('space-y-4', className)}
				data-testid="holder-reputation-loading"
				role="status"
			>
				<Skeleton className="h-32 w-full" />
				<Skeleton className="h-44 w-full" />
			</div>
		);
	}

	if (isError || !data) {
		return (
			<p
				role="alert"
				className={cn('text-sm text-red-300', className)}
				data-testid="holder-reputation-error"
			>
				Couldn&apos;t load holder reputation ratings. Please try again later.
			</p>
		);
	}

	return (
		<HolderReputationView
			reputation={data}
			creatorName={creatorName}
			walletAddress={walletAddress}
			keyBalance={keyBalance}
			isSubmitting={submitMutation.isPending}
			onSubmitRating={async input => {
				await submitMutation.mutateAsync(input);
			}}
			className={className}
		/>
	);
}

export default HolderReputationSection;
