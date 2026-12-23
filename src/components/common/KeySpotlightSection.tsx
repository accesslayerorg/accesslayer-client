import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import SpotlightBidForm from '@/components/auction/SpotlightBidForm';
import {
	useSpotlightAuction,
	useSpotlightBidHistory,
	useSpotlightBids,
} from '@/hooks/useSpotlightAuction';
import { useCancelSpotlightBidMutation } from '@/hooks/useCreatorContractActions';
import {
	formatAuctionBidAmount,
	shortenWalletAddress,
} from '@/utils/auctionBid.utils';
import {
	findMyActiveSpotlightBid,
	formatSpotlightTimeRemaining,
	isSpotlightBidOutbid,
} from '@/utils/spotlightAuction.utils';

const LABEL_CLASS =
	'text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40';

/** Re-renders once a second so the epoch countdown stays live (#1584). */
function useNow(intervalMs = 1_000) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
		return () => window.clearInterval(timer);
	}, [intervalMs]);
	return now;
}

interface KeySpotlightSectionProps {
	creatorId: string;
	userAddress?: string;
}

/**
 * Spotlight bid section on the key profile (#1584): current highest bid and
 * epoch countdown, a Place Bid modal with fee breakdown, the wallet's active
 * bid chip with Increase/Cancel, an outbid banner, and the current epoch's
 * bid history. Renders nothing while loading or when the round cannot load,
 * so a spotlight outage never breaks the key profile.
 */
export default function KeySpotlightSection({
	creatorId,
	userAddress,
}: KeySpotlightSectionProps) {
	const now = useNow();
	const [isBidModalOpen, setIsBidModalOpen] = useState(false);
	const { data: auction, isError } = useSpotlightAuction(creatorId);
	const { data: myBids = [] } = useSpotlightBids(creatorId, userAddress);
	const { data: history = [] } = useSpotlightBidHistory(creatorId);
	const cancelMutation = useCancelSpotlightBidMutation(creatorId);

	if (isError || !auction) return null;

	const timeRemaining = formatSpotlightTimeRemaining(auction.endsAt, now);
	const isEpochOpen = timeRemaining !== null;
	const myActiveBid = findMyActiveSpotlightBid(myBids);
	const outbid = isSpotlightBidOutbid(myBids, auction.highestBid);
	const sortedHistory = [...history].sort(
		(a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime()
	);

	return (
		<section
			aria-labelledby="key-spotlight-heading"
			data-testid="key-spotlight-section"
			className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
		>
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2
						id="key-spotlight-heading"
						className="font-grotesque text-xl font-black tracking-tight"
					>
						Spotlight
						{auction.epoch != null ? ` · Epoch ${auction.epoch}` : ''}
					</h2>
					<p className="mt-1 text-sm text-white/50">
						Bid for this key&apos;s spotlight slot. The highest bid holds
						it when the epoch ends.
					</p>
				</div>
				<Button
					type="button"
					data-testid="key-spotlight-place-bid"
					disabled={!isEpochOpen || !userAddress}
					onClick={() => setIsBidModalOpen(true)}
				>
					{userAddress ? 'Place Bid' : 'Connect wallet to bid'}
				</Button>
			</div>

			{outbid && myActiveBid && (
				<p
					role="alert"
					data-testid="key-spotlight-outbid-banner"
					className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm font-bold text-red-300"
				>
					You&apos;ve been outbid — your bid of{' '}
					{formatAuctionBidAmount(myActiveBid.amount)} is no longer leading
					{auction.highestBid != null
						? ` (highest bid ${formatAuctionBidAmount(auction.highestBid)})`
						: ''}
					. Increase your bid to retake the spotlight.
				</p>
			)}

			<dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
				<div>
					<dt className={LABEL_CLASS}>Current highest bid</dt>
					<dd
						className="mt-1 font-jakarta font-bold text-amber-400"
						data-testid="key-spotlight-highest-bid"
					>
						{auction.highestBid != null
							? formatAuctionBidAmount(auction.highestBid)
							: 'No bids yet'}
					</dd>
				</div>
				<div>
					<dt className={LABEL_CLASS}>Leading wallet</dt>
					<dd
						className="mt-1 font-jakarta font-bold"
						data-testid="key-spotlight-leader"
					>
						{auction.currentWinnerWallet
							? userAddress &&
								auction.currentWinnerWallet.toLowerCase() ===
									userAddress.toLowerCase()
								? 'You'
								: shortenWalletAddress(auction.currentWinnerWallet)
							: 'Unclaimed'}
					</dd>
				</div>
				<div>
					<dt className={LABEL_CLASS}>Epoch ends in</dt>
					<dd
						className="mt-1 font-jakarta font-bold"
						data-testid="key-spotlight-countdown"
					>
						{isEpochOpen ? timeRemaining : 'Epoch closed'}
					</dd>
				</div>
			</dl>

			{myActiveBid && (
				<div
					data-testid="key-spotlight-my-active-bid"
					className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3"
				>
					<span className="text-sm font-bold text-amber-300">
						My Active Bid: {formatAuctionBidAmount(myActiveBid.amount)}
						{myActiveBid.status === 'outbid' ? ' (outbid)' : ' (leading)'}
					</span>
					<Button
						type="button"
						size="sm"
						data-testid="key-spotlight-increase"
						disabled={!isEpochOpen}
						onClick={() => setIsBidModalOpen(true)}
					>
						Increase
					</Button>
					<Button
						type="button"
						size="sm"
						variant="outline"
						data-testid="key-spotlight-cancel"
						disabled={cancelMutation.isPending}
						onClick={() =>
							cancelMutation.mutate({
								bidId: myActiveBid.id,
								slotId: myActiveBid.slotId,
							})
						}
					>
						{cancelMutation.isPending ? 'Cancelling…' : 'Cancel'}
					</Button>
				</div>
			)}

			<div className="mt-6">
				<h3 className="font-grotesque text-base font-black tracking-tight">
					Bid history — current epoch
				</h3>
				{sortedHistory.length === 0 ? (
					<p
						className="mt-2 text-sm text-white/50"
						data-testid="key-spotlight-history-empty"
					>
						No bids in this epoch yet.
					</p>
				) : (
					<ul
						className="mt-3 space-y-2"
						data-testid="key-spotlight-history"
					>
						{sortedHistory.map(bid => (
							<li
								key={bid.id}
								className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm"
							>
								<span className="font-bold text-white">
									{formatAuctionBidAmount(bid.amount)}
								</span>
								<span className="text-white/60">
									{userAddress &&
									bid.wallet.toLowerCase() ===
										userAddress.toLowerCase()
										? 'You'
										: shortenWalletAddress(bid.wallet)}
								</span>
								<time
									dateTime={bid.placedAt}
									className="text-xs text-white/40"
								>
									{new Date(bid.placedAt).toLocaleString()}
								</time>
							</li>
						))}
					</ul>
				)}
			</div>

			<Dialog open={isBidModalOpen} onOpenChange={setIsBidModalOpen}>
				<DialogContent data-testid="key-spotlight-bid-modal">
					<DialogHeader>
						<DialogTitle>
							{myActiveBid
								? 'Increase spotlight bid'
								: 'Place spotlight bid'}
						</DialogTitle>
						<DialogDescription>
							Current highest bid:{' '}
							{auction.highestBid != null
								? formatAuctionBidAmount(auction.highestBid)
								: 'no bids yet'}
							{isEpochOpen ? ` · epoch ends in ${timeRemaining}` : ''}.
							Review the fee breakdown before submitting.
						</DialogDescription>
					</DialogHeader>
					<SpotlightBidForm
						creatorId={creatorId}
						slots={auction.slots}
						highestBid={auction.highestBid}
						minIncrement={auction.minIncrement}
						feeBps={auction.feeBps}
						disabled={!isEpochOpen || !userAddress}
						onPlaced={() => setIsBidModalOpen(false)}
					/>
				</DialogContent>
			</Dialog>
		</section>
	);
}
