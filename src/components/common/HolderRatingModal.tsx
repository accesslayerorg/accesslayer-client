import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
	HOLDER_RATING_COMMENT_MAX_LENGTH,
	HOLDER_REPUTATION_MAX_SCORE,
	HOLDER_REPUTATION_MIN_SCORE,
	clampHolderScore,
	getHolderReputationTier,
	getStarFillFractions,
	scoreToStarRating,
	truncateWalletAddress,
} from '@/utils/holderReputation.utils';

export interface HolderRatingModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	walletAddress: string;
	creatorName?: string;
	initialScore?: number;
	initialComment?: string | null;
	isSubmitting?: boolean;
	onSubmit: (input: {
		score: number;
		walletAddress: string;
		comment?: string;
	}) => Promise<void> | void;
}

const TIER_ACCENT_CLASSNAMES = {
	excellent: 'text-emerald-300',
	good: 'text-amber-300',
	fair: 'text-orange-300',
	poor: 'text-rose-300',
} as const;

const SLIDER_TICKS = [0, 25, 50, 75, 100] as const;

/**
 * Modal for eligible key holders (key balance > 0) to submit a 0–100
 * reputation score and optional comment (#1672).
 */
export function HolderRatingModal({
	open,
	onOpenChange,
	walletAddress,
	creatorName,
	initialScore = 50,
	initialComment = '',
	isSubmitting = false,
	onSubmit,
}: HolderRatingModalProps) {
	const [score, setScore] = useState<number>(() =>
		Math.round(clampHolderScore(initialScore))
	);
	const [comment, setComment] = useState<string>(initialComment ?? '');
	const [submitError, setSubmitError] = useState<string | null>(null);

	useEffect(() => {
		if (open) {
			setScore(Math.round(clampHolderScore(initialScore)));
			setComment(initialComment ?? '');
			setSubmitError(null);
		}
	}, [open, initialScore, initialComment]);

	const charCount = Array.from(comment).length;
	const overLimit = charCount > HOLDER_RATING_COMMENT_MAX_LENGTH;
	const tier = getHolderReputationTier(score);
	const starFills = getStarFillFractions(score);
	const starRating = scoreToStarRating(score);

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (overLimit || isSubmitting) return;

		setSubmitError(null);
		const trimmedComment = comment.trim();

		try {
			await onSubmit({
				score: Math.round(clampHolderScore(score)),
				walletAddress,
				comment: trimmedComment ? trimmedComment : undefined,
			});
			onOpenChange(false);
		} catch (error) {
			setSubmitError(
				error instanceof Error
					? error.message
					: 'Could not submit rating. Please try again.'
			);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="border-white/10 bg-[#0b1726] text-white sm:max-w-md"
				data-testid="holder-rating-modal"
			>
				<DialogHeader>
					<DialogTitle className="font-grotesque text-xl font-bold text-white">
						Submit Reputation Rating
					</DialogTitle>
					<DialogDescription className="text-sm text-white/60">
						{creatorName
							? `Rate ${creatorName}'s reliability as a key holder. Ratings are weighted by your key balance.`
							: 'Rate this creator on a 0–100 scale. Ratings are weighted by your key balance.'}
					</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={event => {
						void handleSubmit(event);
					}}
					className="space-y-5"
				>
					<div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
						<div className="flex items-center justify-between gap-3">
							<label
								htmlFor="holder-rating-slider"
								className="text-xs font-semibold uppercase tracking-wider text-white/60"
							>
								Reputation Score
							</label>
							<div
								className={cn(
									'font-jakarta text-2xl font-black tabular-nums',
									TIER_ACCENT_CLASSNAMES[tier]
								)}
								data-testid="holder-rating-modal-score"
							>
								{score}
								<span className="ml-1 text-xs font-semibold text-white/40">
									/ {HOLDER_REPUTATION_MAX_SCORE}
								</span>
							</div>
						</div>

						<div
							className="mt-2 flex items-center gap-1"
							aria-label={`${starRating.toFixed(1)} out of 5 stars`}
						>
							{starFills.map((fill, index) => (
								<span
									key={index}
									className="relative inline-flex size-4 shrink-0"
									aria-hidden="true"
								>
									<Star className="size-4 text-white/20" />
									{fill > 0 && (
										<span
											className="absolute inset-y-0 left-0 overflow-hidden"
											style={{ width: `${Math.round(fill * 100)}%` }}
										>
											<Star className="size-4 fill-amber-400 text-amber-400" />
										</span>
									)}
								</span>
							))}
							<span className="ml-2 text-xs tabular-nums text-white/50">
								{starRating.toFixed(1)} / 5
							</span>
						</div>

						<input
							id="holder-rating-slider"
							type="range"
							min={HOLDER_REPUTATION_MIN_SCORE}
							max={HOLDER_REPUTATION_MAX_SCORE}
							step={1}
							value={score}
							onChange={event =>
								setScore(Math.round(clampHolderScore(Number(event.target.value))))
							}
							aria-valuemin={HOLDER_REPUTATION_MIN_SCORE}
							aria-valuemax={HOLDER_REPUTATION_MAX_SCORE}
							aria-valuenow={score}
							aria-label="Reputation score from 0 to 100"
							disabled={isSubmitting}
							data-testid="holder-rating-slider"
							className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
						/>

						<div
							className="mt-1.5 flex justify-between text-[11px] tabular-nums text-white/40"
							aria-hidden="true"
						>
							{SLIDER_TICKS.map(tick => (
								<span key={tick}>{tick}</span>
							))}
						</div>
					</div>

					<div>
						<label
							htmlFor="holder-rating-comment"
							className="mb-1.5 block text-xs font-semibold text-white/70"
						>
							Comment (optional)
						</label>
						<Textarea
							id="holder-rating-comment"
							value={comment}
							onChange={event => setComment(event.target.value)}
							placeholder="Share why you rated this creator's reliability..."
							rows={3}
							disabled={isSubmitting}
							data-testid="holder-rating-comment"
							className="border-white/10 bg-white/[0.03] text-sm text-white placeholder:text-white/35"
						/>
						<div className="mt-1 flex items-center justify-between text-[11px]">
							<span className="font-mono text-white/40">
								Wallet: {truncateWalletAddress(walletAddress)}
							</span>
							<span
								className={cn(
									'tabular-nums',
									overLimit ? 'text-rose-300' : 'text-white/45'
								)}
								data-testid="holder-rating-comment-count"
							>
								{charCount}/{HOLDER_RATING_COMMENT_MAX_LENGTH}
							</span>
						</div>
						{overLimit && (
							<p
								role="alert"
								className="mt-1 text-xs text-rose-300"
								data-testid="holder-rating-comment-error"
							>
								Comment must be {HOLDER_RATING_COMMENT_MAX_LENGTH} characters or
								less.
							</p>
						)}
					</div>

					{submitError && (
						<p
							role="alert"
							className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
							data-testid="holder-rating-submit-error"
						>
							{submitError}
						</p>
					)}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={isSubmitting}
							className="border-white/15 bg-transparent text-white hover:bg-white/10"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={overLimit || isSubmitting}
							data-testid="holder-rating-modal-submit"
							className="bg-amber-400 font-bold text-slate-950 hover:bg-amber-300"
						>
							{isSubmitting ? 'Submitting…' : 'Submit Rating'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export default HolderRatingModal;
