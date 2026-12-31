import { CheckCircle2, Clock, Lock, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
	computePollTallies,
	formatTimeRemaining,
	type CommunityPoll,
} from '@/utils/communityPolls.utils';

interface PollCardProps {
	poll: CommunityPoll;
	viewerWallet?: string | null;
	userHolding: number;
	now?: number;
	onVote: (pollId: string, optionId: string) => void;
}

export default function PollCard({
	poll,
	viewerWallet,
	userHolding,
	now = Date.now(),
	onVote,
}: PollCardProps) {
	const summary = computePollTallies(poll, viewerWallet, now);
	const canVote = !summary.closed && Boolean(viewerWallet) && userHolding >= 1;
	const timeLabel = formatTimeRemaining(poll.endsAt, now);

	return (
		<article
			data-testid={`poll-card-${poll.id}`}
			data-poll-status={summary.closed ? 'closed' : 'active'}
			className="rounded-2xl border border-white/10 bg-black/20 p-5"
		>
			<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
				<h3 className="text-base font-bold leading-snug text-white">
					{poll.question}
				</h3>
				<span
					className={cn(
						'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
						summary.closed
							? 'border border-white/15 bg-white/5 text-white/70'
							: 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
					)}
				>
					<Clock className="h-3.5 w-3.5" aria-hidden="true" />
					{summary.closed ? 'Closed' : timeLabel}
				</span>
			</div>

			<div className="space-y-2.5">
				{summary.options.map(option => {
					const interactive = !summary.closed;
					return (
						<button
							key={option.id}
							type="button"
							disabled={!canVote}
							aria-pressed={option.isSelected}
							data-testid={`poll-option-${poll.id}-${option.id}`}
							data-winner={option.isWinner ? 'true' : 'false'}
							onClick={() => {
								if (canVote) onVote(poll.id, option.id);
							}}
							className={cn(
								'relative w-full overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-colors',
								option.isWinner
									? 'border-emerald-400/60 bg-emerald-500/10'
									: option.isSelected
										? 'border-amber-400/60 bg-amber-400/10'
										: 'border-white/10 bg-white/[0.03]',
								canVote &&
									'cursor-pointer hover:border-amber-300/60 hover:bg-white/[0.06]',
								!canVote && interactive && 'cursor-not-allowed opacity-85'
							)}
						>
							<div
								aria-hidden="true"
								data-testid={`poll-bar-${poll.id}-${option.id}`}
								style={{ width: `${option.percentage}%` }}
								className={cn(
									'pointer-events-none absolute inset-y-0 left-0 transition-all duration-300',
									option.isWinner
										? 'bg-emerald-400/25'
										: option.isSelected
											? 'bg-amber-400/20'
											: 'bg-white/10'
								)}
							/>
							<div className="relative z-10 flex items-center justify-between gap-3">
								<span className="flex items-center gap-2 text-sm font-medium text-white">
									{option.isWinner && (
										<Trophy
											className="h-4 w-4 shrink-0 text-emerald-300"
											aria-hidden="true"
										/>
									)}
									{!option.isWinner && option.isSelected && (
										<CheckCircle2
											className="h-4 w-4 shrink-0 text-amber-300"
											aria-hidden="true"
										/>
									)}
									<span>{option.label}</span>
									{option.isWinner && (
										<span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
											Winner
										</span>
									)}
								</span>
								<span className="shrink-0 text-xs font-semibold tabular-nums text-white/80">
									{option.percentage}% ({option.votes})
								</span>
							</div>
						</button>
					);
				})}
			</div>

			<div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/55">
				<span data-testid={`poll-total-votes-${poll.id}`}>
					{summary.totalVotes}{' '}
					{summary.totalVotes === 1 ? 'vote' : 'votes'}
				</span>
				{!summary.closed && !canVote && (
					<span className="inline-flex items-center gap-1 text-amber-200/80">
						<Lock className="h-3.5 w-3.5" aria-hidden="true" />
						{viewerWallet
							? 'Hold at least 1 unit of this key to vote'
							: 'Connect a wallet holding at least 1 unit of this key to vote'}
					</span>
				)}
				{!summary.closed && canVote && summary.viewerChoiceId && (
					<span className="text-amber-200/85">
						Vote recorded — click another option to change your choice
					</span>
				)}
			</div>
		</article>
	);
}
