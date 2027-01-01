import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAccount } from 'wagmi';
import { useGovernanceProposals } from '@/hooks/useGovernanceProposals';
import { useWalletHoldings } from '@/hooks/useWallet';
import ProposalCard from '@/components/common/ProposalCard';
import ProposalVoteModal from '@/components/common/ProposalVoteModal';
import CreateProposalDialog from '@/components/common/CreateProposalDialog';
import GovernanceVotedHistory from '@/components/common/GovernanceVotedHistory';
import { Button } from '@/components/ui/button';
import type { Proposal, ProposalStatus } from '@/types/governance';
import { cn } from '@/lib/utils';

const STATUS_FILTERS: Array<{ label: string; value: ProposalStatus | 'all' }> = [
	{ label: 'All', value: 'all' },
	{ label: 'Active', value: 'active' },
	{ label: 'Passed', value: 'passed' },
	{ label: 'Failed', value: 'failed' },
	{ label: 'Executed', value: 'executed' },
];

function GovernancePageContent() {
	const { data: proposals, isLoading, error } = useGovernanceProposals();
	const { address } = useAccount();
	const { data: holdings = [] } = useWalletHoldings(address ?? '');
	const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'all'>('all');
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
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-2xl font-bold">Governance</h1>
				<CreateProposalDialog />
			</div>

			<div className="flex flex-wrap gap-2">
				{STATUS_FILTERS.map(filter => (
					<Button
						key={filter.value}
						variant={statusFilter === filter.value ? 'default' : 'outline'}
						size="sm"
						onClick={() => setStatusFilter(filter.value)}
					>
						{filter.label}
					</Button>
				))}
			</div>

			{isLoading && <p>Loading proposals...</p>}
			{error && <p className="text-red-500">Failed to load proposals.</p>}

			{!isLoading && !error && (
				<div className="space-y-4">
					{filtered && filtered.length > 0 ? (
						filtered.map(proposal => (
							<div key={proposal.id} id={`proposal-${proposal.id}`}>
								<ProposalCard
									proposal={proposal}
									onVote={() => setVotingProposal(proposal)}
								/>
							</div>
						))
					) : (
						<p className="text-muted-foreground">No proposals found.</p>
					)}
				</div>
			)}

			<div className="space-y-4">
				<h2 className="text-xl font-semibold">Voted History</h2>
				<GovernanceVotedHistory />
			</div>

			{votingProposal && (
				<ProposalVoteModal
					proposal={votingProposal}
					weight={activeProposalVoteWeight}
					onClose={() => setVotingProposal(null)}
				/>
			)}
		</div>
	);
}

export default function GovernancePage() {
	return <GovernancePageContent />;
}
