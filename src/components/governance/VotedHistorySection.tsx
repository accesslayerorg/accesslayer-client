import { Link } from 'react-router';
import { Check, Clock3, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { VotedProposal } from '@/types/governance';
import { cn } from '@/lib/utils';
import { formatCompactNumber } from '@/utils/numberFormat.utils';

type OutcomeFilter = 'all' | VotedProposal['outcome'];

const OUTCOME_FILTERS: Array<{ label: string; value: OutcomeFilter }> = [
	{ label: 'All', value: 'all' },
	{ label: 'Passed', value: 'passed' },
	{ label: 'Failed', value: 'failed' },
	{ label: 'Pending', value: 'pending' },
];

const OUTCOME_STYLES: Record<VotedProposal['outcome'], string> = {
	passed: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
	failed: 'border-red-400/30 bg-red-400/10 text-red-300',
	pending: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
};

function formatDate(value: string): string {
	const date = new Date(value);
	return Number.isNaN(date.getTime())
		? 'Unknown date'
		: date.toLocaleDateString('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
			});
}

function outcomeLabel(outcome: VotedProposal['outcome']): string {
	return outcome.charAt(0).toUpperCase() + outcome.slice(1);
}

function ResultIcon({ outcome }: { outcome: VotedProposal['outcome'] }) {
	if (outcome === 'passed')
		return <Check className="size-3" aria-hidden="true" />;
	if (outcome === 'failed') return <X className="size-3" aria-hidden="true" />;
	return <Clock3 className="size-3" aria-hidden="true" />;
}

interface VotedHistorySectionProps {
	items: VotedProposal[];
	isLoading?: boolean;
	isError?: boolean;
	isConnected: boolean;
}

export default function VotedHistorySection({
	items,
	isLoading = false,
	isError = false,
	isConnected,
}: VotedHistorySectionProps) {
	const [filter, setFilter] = useState<OutcomeFilter>('all');
	const filtered = useMemo(
		() =>
			filter === 'all'
				? items
				: items.filter(item => item.outcome === filter),
		[filter, items]
	);

	return (
		<section
			aria-labelledby="voted-history-heading"
			data-testid="voted-history-section"
			className="mt-12 border-t border-white/[0.08] pt-8"
		>
			<div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-400/80">
						Your participation
					</p>
					<h2
						id="voted-history-heading"
						className="mt-1 font-jakarta text-2xl font-black tracking-tight"
					>
						Voted history
					</h2>
					<p className="mt-1 text-sm text-white/50">
						Review your choices, voting weight, and the outcome of each
						proposal.
					</p>
				</div>
				{isConnected && (
					<div
						role="group"
						aria-label="Filter voted history by outcome"
						className="flex flex-wrap gap-1.5"
					>
						{OUTCOME_FILTERS.map(option => (
							<button
								key={option.value}
								type="button"
								aria-pressed={filter === option.value}
								data-testid={`voted-history-filter-${option.value}`}
								onClick={() => setFilter(option.value)}
								className={cn(
									'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
									filter === option.value
										? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
										: 'border-white/10 bg-white/[0.04] text-white/50 hover:text-white/80'
								)}
							>
								{option.label}
							</button>
						))}
					</div>
				)}
			</div>

			{!isConnected && (
				<div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/45">
					Connect your wallet to see the proposals you have voted on.
				</div>
			)}
			{isConnected && isLoading && (
				<div
					data-testid="voted-history-loading"
					className="h-28 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
				/>
			)}
			{isConnected && isError && (
				<div
					role="alert"
					className="rounded-2xl border border-dashed border-red-500/30 p-8 text-center text-sm text-red-300"
				>
					Unable to load your voted history. Please try again.
				</div>
			)}
			{isConnected && !isLoading && !isError && filtered.length === 0 && (
				<div
					data-testid="voted-history-empty"
					className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/45"
				>
					{items.length === 0
						? 'You have not voted on any proposals yet.'
						: `No ${filter} voted proposals.`}
				</div>
			)}
			{isConnected && !isLoading && !isError && filtered.length > 0 && (
				<ul data-testid="voted-history-list" className="space-y-3">
					{filtered.map(({ proposal, vote, outcome, won }) => (
						<li
							key={`${proposal.id}-${vote.id ?? vote.timestamp}`}
							data-testid={`voted-history-item-${proposal.id}`}
							className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4"
						>
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div className="min-w-0">
									<Link
										to={`/governance/${encodeURIComponent(proposal.id)}`}
										className="font-semibold text-white hover:text-amber-200"
									>
										{proposal.title}
									</Link>
									<p className="mt-1 text-xs text-white/40">
										Voted {formatDate(vote.timestamp)}
									</p>
								</div>
								<span
									className={cn(
										'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold',
										OUTCOME_STYLES[outcome]
									)}
								>
									<ResultIcon outcome={outcome} />
									{outcomeLabel(outcome)}
								</span>
							</div>
							<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/55">
								<span>
									Choice:{' '}
									<strong className="capitalize text-white/85">
										{vote.direction}
									</strong>
								</span>
								<span>
									Weight:{' '}
									<strong className="text-white/85">
										{formatCompactNumber(vote.weight)}
									</strong>
								</span>
								{won !== null && (
									<strong
										className={
											won ? 'text-emerald-300' : 'text-red-300'
										}
									>
										{won ? 'Won' : 'Lost'}
									</strong>
								)}
							</div>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
