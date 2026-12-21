// src/components/common/RecentTipsFeed.tsx
import { useRelativeTime } from '@/hooks/useRelativeTime';
import makeBlockie from 'ethereum-blockies-base64';
import { formatNumber } from '@/utils/numberFormat.utils';
import type { RecentTip } from '@/services/tips.service';

export interface RecentTipsFeedProps {
	tips: RecentTip[];
}

function TipEntry({ tip }: { tip: RecentTip }) {
	const timeAgo = useRelativeTime(tip.createdAt);
	const avatar = makeBlockie(tip.wallet);

	return (
		<div
			key={tip.id}
			className="flex items-start gap-3 px-3 py-2.5 border-b border-white/5 last:border-0"
			data-testid="recent-tip-row"
		>
			<img
				src={avatar}
				alt=""
				className="size-8 shrink-0 rounded-full border border-white/10"
				aria-hidden="true"
			/>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className="text-sm font-medium text-white truncate">
						{tip.wallet}
					</span>
					{tip.message && (
						<span
							className="text-xs font-medium text-amber-400/90"
							title={tip.message}
						>
							“{tip.message}”
						</span>
					)}
				</div>
				<div className="flex items-center gap-2 text-xs text-white/50 mt-0.5">
					<span data-testid="recent-tip-amount">
						{formatNumber(tip.amount)} XLM
					</span>
					<span>•</span>
					<span data-testid="recent-tip-time">{timeAgo}</span>
				</div>
			</div>
		</div>
	);
}

const RecentTipsFeed: React.FC<RecentTipsFeedProps> = ({ tips }) => {
	if (tips.length === 0) {
		return (
			<p className="py-8 text-center text-sm text-white/50" data-testid="recent-tips-empty">
				No recent tips yet.
			</p>
		);
	}

	return (
		<section className="space-y-1" data-testid="recent-tips-feed">
			{tips.map(tip => (
				<TipEntry key={tip.id} tip={tip} />
			))}
		</section>
	);
};

export default RecentTipsFeed;
