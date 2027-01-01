import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAccount } from 'wagmi';
import {
	useGovernanceProposals,
	useGovernanceVotedHistory,
} from '@/hooks/useGovernanceProposals';
import { useWalletHoldings } from '@/hooks/useWallet';
import ProposalCard from '@/components/common/ProposalCard';
import ProposalVoteModal from '@/components/common/ProposalVoteModal';
import CreateProposalDialog from '@/components/common/CreateProposalDialog';
import { Button } from '@/components/ui/button';
import type { Proposal, ProposalStatus } from '@/types/governance';
import { cn } from '@/lib/utils';
import { ArrowLeft, Filter } from 'lucide-react';
import VotedHistorySection from '@/components/governance/VotedHistorySection';

const STATUS_FILTERS: Array<{ label: string; value: ProposalStatus | 'all' }> =
	[
		{ label: 'All', value: 'all' },
		{ label: 'Active', value: 'active' },
		{ label: 'Passed', value: 'passed' },
		{ label: 'Failed', value: 'failed' },
		{ label: 'Executed', value: 'executed' },
	];

function GovernancePageContent() {
	const { data: proposals, isLoading, error } = useGovernanceProposals();
	const { address, isConnected } = useAccount();
	const { data: holdings = [] } = useWalletHoldings(address ?? '');
	const votedHistory = useGovernanceVotedHistory(address);
	const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'all'>(
		'all'
	);
	const [votingProposal, setVotingProposal] = useState<Proposal | null>(null);
	const [searchParams] = useSearchParams();
	const targetProposalId = searchParams.get('proposal');

	const totalHoldingsWeight = useMemo(
		() => holdings.reduce((sum, h) => sum + (h.quantity ?? 0), 0),
		[holdings]
	);

	const activeProposalVoteWeight = useMemo(() => {
		if (!votingProposal) return totalHoldingsWeight;
		const matchingHolding = holdings.find(
			h => h.creatorId === votingProposal.creatorId
		);
		return matchingHolding?.quantity ?? totalHoldingsWeight;
	}, [votingProposal, holdings, totalHoldingsWeight]);

	useEffect(() => {
		if (targetProposalId && !isLoading) {
			const el = document.getElementById(`proposal-${targetProposalId}`);
			if (el) {
				el.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
		}
	}, [targetProposalId, isLoading]);

	const filtered = proposals?.filter(p => {
		if (statusFilter === 'all') return true;
		if (statusFilter === 'failed') {
			return p.status === 'failed' || p.status === 'rejected';
		}
		return p.status === statusFilter;
	});

	const activeCount =
		proposals?.filter(p => p.status === 'active').length ?? 0;

	return (
		<main className="min-h-screen bg-[#06111f] px-4 py-8 text-white sm:px-6 lg:px-8">
			<div className="mx-auto max-w-4xl">
				{/* Back nav */}
				<Link
					to="/"
					className="mb-6 inline-flex items-center gap-1.5 text-sm text-white/40 transition-colors hover:text-white/70"
				>
					<ArrowLeft className="size-4" aria-hidden="true" />
					Back to marketplace
				</Link>

				{/* Header */}
				<div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div>
						<p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-400/80">
							Governance
						</p>
						<h1 className="mt-1 font-jakarta text-3xl font-black tracking-tight sm:text-4xl">
							Proposals
						</h1>
						<p className="mt-2 max-w-lg text-sm text-white/50">
							{activeCount > 0
								? `${activeCount} active proposal${activeCount === 1 ? '' : 's'} require${activeCount === 1 ? 's' : ''} your vote.`
								: 'No active proposals at the moment.'}
						</p>
						<Link
							to="/governance/activity"
							className="mt-2 inline-block text-xs font-semibold text-amber-300/80 hover:text-amber-200 hover:underline"
						>
							View admin & privileged change activity
						</Link>
					</div>
					<CreateProposalDialog
						trigger={
							<Button
								type="button"
								size="sm"
								data-testid="governance-create-proposal"
								className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/10 font-bold text-amber-300 hover:bg-amber-400/20"
							>
								Create Proposal
							</Button>
						}
					/>
				</div>

				{/* Filters */}
				<div className="mb-6 flex flex-wrap items-center gap-2">
					<Filter className="size-3.5 text-white/30" aria-hidden="true" />
					{STATUS_FILTERS.map(f => (
						<button
							key={f.value}
							type="button"
							data-testid={`status-filter-${f.value}`}
							onClick={() => setStatusFilter(f.value)}
							className={cn(
								'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
								statusFilter === f.value
									? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
									: 'border-white/10 bg-white/[0.04] text-white/50 hover:border-white/20 hover:text-white/70'
							)}
						>
							{f.label}
						</button>
					))}
				</div>

				{/* Loading skeleton */}
				{isLoading && (
					<div className="space-y-4">
						{Array.from({ length: 3 }).map((_, i) => (
							<div
								key={i}
								className="h-48 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
							/>
						))}
					</div>
				)}

				{/* Error state */}
				{error && (
					<div className="rounded-2xl border border-dashed border-red-500/30 p-8 text-center">
						<p className="text-sm text-red-400">
							Unable to load proposals. Please try again.
						</p>
					</div>
				)}

				{/* Empty state */}
				{!isLoading && !error && filtered && filtered.length === 0 && (
					<div
						data-testid="governance-empty-state"
						className="rounded-2xl border border-dashed border-white/10 p-8 text-center"
					>
						<p className="text-sm text-white/40">
							{statusFilter === 'all'
								? 'No proposals yet.'
								: `No ${statusFilter} proposals.`}
						</p>
					</div>
				)}

				{/* Proposal cards */}
				{!isLoading && !error && filtered && filtered.length > 0 && (
					<div
						className="space-y-4"
						data-testid="governance-proposal-list"
					>
						{filtered.map(proposal => (
							<div
								key={proposal.id}
								id={`proposal-${proposal.id}`}
								className={cn(
									'rounded-2xl transition-all duration-300',
									targetProposalId === proposal.id &&
										'ring-2 ring-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.15)]'
								)}
							>
								<ProposalCard
									proposal={proposal}
									onVoteClick={p => setVotingProposal(p)}
								/>
							</div>
						))}
					</div>
				)}

				<VotedHistorySection
					items={votedHistory.data ?? []}
					isLoading={votedHistory.isLoading}
					isError={votedHistory.isError}
					isConnected={Boolean(isConnected && address)}
				/>

				<ProposalVoteModal
					open={Boolean(votingProposal)}
					onOpenChange={open => !open && setVotingProposal(null)}
					proposal={votingProposal}
					voterAddress={address}
					voteWeight={activeProposalVoteWeight}
				/>
			</div>
		</main>
	);
}

export default function GovernancePage() {
	return <GovernancePageContent />;
}
