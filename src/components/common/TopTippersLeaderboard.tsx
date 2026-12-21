// src/components/common/TopTippersLeaderboard.tsx
import { useRelativeTime } from '@/hooks/useRelativeTime';
import { formatNumber } from '@/utils/numberFormat.utils';
import TruncatedAddress from '@/components/common/TruncatedAddress';
import type { TipLeaderboardEntry } from '@/services/tips.service';

export interface TopTippersLeaderboardProps {
	entries: TipLeaderboardEntry[];
}

function TopTipperRow({ entry }: { entry: TipLeaderboardEntry }) {
	const lastTipLabel = useRelativeTime(entry.lastTipAt);

	return (
		<li
			key={entry.wallet}
			className="flex items-center justify-between gap-3 px-3 py-2.5"
			data-testid="top-tipper-row"
		>
			<div className="flex items-center gap-3">
				<span
					className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xs font-bold text-white/70"
					data-testid="top-tipper-rank"
					aria-label={`Rank ${entry.rank}`}
				>
					#{entry.rank}
				</span>
				<div className="min-w-0">
					<span className="block text-sm font-medium text-white">
						<TruncatedAddress address={entry.wallet} />
					</span>
					<span className="text-xs text-white/50" data-testid="top-tipper-last-tip">
						{lastTipLabel}
					</span>
				</div>
			</div>
			<div className="flex items-end gap-2 text-right">
				<span
					className="text-sm font-semibold text-amber-300/90 tabular-nums"
					data-testid="top-tipper-total"
				>
					{formatNumber(entry.totalTipped)}
				</span>
				<span className="text-xs text-white/40">XLM</span>
			</div>
		</li>
	);
}

const TopTippersLeaderboard: React.FC<TopTippersLeaderboardProps> = ({
	entries,
}) => {
	if (entries.length === 0) {
		return (
			<p className="py-8 text-center text-sm text-white/50" data-testid="top-tippers-empty">
				No tippers yet. Be the first to send a tip!
			</p>
		);
	}

	return (
		<section className="space-y-2">
			<div className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-white/45 uppercase tracking-wider">
				<span>Rank</span>
				<span className="truncate">Wallet</span>
				<span className="text-right">Total Tipped</span>
				<span className="text-right">Last Tip</span>
			</div>
			<ol className="divide-y divide-white/5 rounded-xl border border-white/5 bg-white/[0.02]" data-testid="top-tippers-list">
				{entries.map(entry => (
					<TopTipperRow key={entry.wallet} entry={entry} />
				))}
			</ol>
		</section>
	);
};

export default TopTippersLeaderboard;
