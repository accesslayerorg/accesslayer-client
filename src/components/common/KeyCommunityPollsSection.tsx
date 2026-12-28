import { useEffect, useMemo, useState } from 'react';
import { useAccount } from 'wagmi';
import { BarChart3, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isOwnWallet } from '@/utils/isOwnWallet';
import {
	castPollVote,
	createCommunityPoll,
	isPollClosed,
	readStoredPolls,
	writeStoredPolls,
	type CommunityPoll,
	type CreatePollInput,
} from '@/utils/communityPolls.utils';
import CreatePollModal from './CreatePollModal';
import PollCard from './PollCard';

interface KeyCommunityPollsSectionProps {
	keyId: string;
	creatorAddress?: string;
	userHolding?: number;
	initialPolls?: CommunityPoll[];
	connectedWalletAddress?: string | null;
	isCreatorOverride?: boolean;
	now?: number;
}

export default function KeyCommunityPollsSection({
	keyId,
	creatorAddress = '',
	userHolding = 0,
	initialPolls,
	connectedWalletAddress,
	isCreatorOverride,
	now: fixedNow,
}: KeyCommunityPollsSectionProps) {
	const { address } = useAccount();
	const viewerWallet =
		connectedWalletAddress !== undefined
			? connectedWalletAddress
			: (address ?? null);

	const [polls, setPolls] = useState<CommunityPoll[]>(() =>
		initialPolls !== undefined ? initialPolls : readStoredPolls(keyId)
	);
	const [createModalOpen, setCreateModalOpen] = useState(false);
	const [voteError, setVoteError] = useState<string | null>(null);
	const [currentTime, setCurrentTime] = useState<number>(
		() => fixedNow ?? Date.now()
	);

	useEffect(() => {
		if (initialPolls !== undefined) {
			setPolls(initialPolls);
		} else {
			setPolls(readStoredPolls(keyId));
		}
	}, [keyId, initialPolls]);

	useEffect(() => {
		if (fixedNow !== undefined) {
			setCurrentTime(fixedNow);
			return;
		}
		const timer = setInterval(() => {
			setCurrentTime(Date.now());
		}, 30_000);
		return () => clearInterval(timer);
	}, [fixedNow]);

	const isCreator =
		isCreatorOverride !== undefined
			? isCreatorOverride
			: isOwnWallet(viewerWallet, creatorAddress || keyId);

	const { activePolls, closedPolls } = useMemo(() => {
		const active: CommunityPoll[] = [];
		const closed: CommunityPoll[] = [];
		for (const poll of polls) {
			if (isPollClosed(poll, currentTime)) {
				closed.push(poll);
			} else {
				active.push(poll);
			}
		}
		return { activePolls: active, closedPolls: closed };
	}, [polls, currentTime]);

	const handleCreatePoll = (input: CreatePollInput) => {
		const created = createCommunityPoll(
			keyId,
			creatorAddress || viewerWallet || keyId,
			input,
			fixedNow ?? Date.now()
		);
		setPolls(prev => {
			const next = [created, ...prev];
			writeStoredPolls(keyId, next);
			return next;
		});
		setVoteError(null);
	};

	const handleVote = (pollId: string, optionId: string) => {
		if (!viewerWallet || userHolding < 1) {
			setVoteError('Hold at least 1 unit of this key to vote.');
			return;
		}
		setVoteError(null);
		setPolls(prev => {
			const next = prev.map(poll => {
				if (poll.id !== pollId) return poll;
				try {
					return castPollVote(
						poll,
						viewerWallet,
						optionId,
						userHolding,
						fixedNow ?? Date.now()
					);
				} catch (err) {
					setVoteError(
						err instanceof Error ? err.message : 'Unable to submit vote.'
					);
					return poll;
				}
			});
			writeStoredPolls(keyId, next);
			return next;
		});
	};

	return (
		<section
			aria-labelledby="community-polls-heading"
			data-testid="community-polls-section"
			className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
		>
			<div className="mb-6 flex flex-wrap items-center justify-between gap-4">
				<div>
					<h2
						id="community-polls-heading"
						className="font-grotesque flex items-center gap-2 text-xl font-black tracking-tight text-white"
					>
						<BarChart3
							className="h-5 w-5 text-amber-300"
							aria-hidden="true"
						/>
						Community Polls
					</h2>
					<p className="mt-1 text-sm text-white/50">
						Holder-gated polls with live vote tallies. Hold at least 1 unit
						of this key to vote.
					</p>
				</div>

				{isCreator && (
					<Button
						type="button"
						onClick={() => setCreateModalOpen(true)}
						className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
					>
						<Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
						Create Poll
					</Button>
				)}
			</div>

			{voteError && (
				<p
					role="alert"
					className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200"
				>
					{voteError}
				</p>
			)}

			{polls.length === 0 ? (
				<p
					data-testid="polls-empty"
					className="rounded-xl border border-white/10 bg-black/15 py-8 text-center text-sm text-white/50"
				>
					No community polls yet.
				</p>
			) : (
				<div className="space-y-6">
					{activePolls.length > 0 && (
						<div className="space-y-3" data-testid="active-polls-list">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
								Active Polls ({activePolls.length})
							</h3>
							<div className="space-y-4">
								{activePolls.map(poll => (
									<PollCard
										key={poll.id}
										poll={poll}
										viewerWallet={viewerWallet}
										userHolding={userHolding}
										now={currentTime}
										onVote={handleVote}
									/>
								))}
							</div>
						</div>
					)}

					{closedPolls.length > 0 && (
						<div className="space-y-3" data-testid="closed-polls-list">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-white/55">
								Closed Polls ({closedPolls.length})
							</h3>
							<div className="space-y-4">
								{closedPolls.map(poll => (
									<PollCard
										key={poll.id}
										poll={poll}
										viewerWallet={viewerWallet}
										userHolding={userHolding}
										now={currentTime}
										onVote={handleVote}
									/>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			<CreatePollModal
				open={createModalOpen}
				onOpenChange={setCreateModalOpen}
				onCreate={handleCreatePoll}
			/>
		</section>
	);
}
