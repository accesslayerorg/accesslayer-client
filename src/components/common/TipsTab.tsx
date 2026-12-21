// src/components/common/TipsTab.tsx
import { useState } from 'react';
import { useTipsLeaderboard, useRecentTips, useSendTip } from '@/hooks/useTips';
import TopTippersLeaderboard from '@/components/common/TopTippersLeaderboard';
import RecentTipsFeed from '@/components/common/RecentTipsFeed';
import SendTipDialog from '@/components/common/SendTipDialog';
import { Button } from '@/components/ui/button';
import { Plus, Clock } from 'lucide-react';

export interface TipsTabProps {
	creatorId: string;
	creatorName: string;
}

const TipsTab: React.FC<TipsTabProps> = ({ creatorId, creatorName }) => {
	const [dialogOpen, setDialogOpen] = useState(false);

	const { data: leaderboard, isLoading: leaderboardLoading } =
		useTipsLeaderboard(creatorId);
	const { data: recentTips, isLoading: recentLoading } = useRecentTips(
		creatorId
	);
	const sendTip = useSendTip(creatorId);

	const handleSend = async (amount: number, message: string | null) => {
		try {
			await sendTip.mutateAsync({ amount, message });
			setDialogOpen(false);
		} catch {
			// Error toast is handled by the mutation; keep dialog open so the user can retry.
		}
	};

	const isLoading = leaderboardLoading || recentLoading;

	if (isLoading) {
		return (
			<div className="flex flex-col items-center justify-center py-16 text-white/50" data-testid="tips-tab-loading">
				Loading tips…
			</div>
		);
	}

	return (
		<div className="space-y-8" data-testid="tips-tab">
			<div className="flex items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<Plus className="size-4 text-amber-400" aria-hidden="true" />
					<h2 className="font-grotesque text-xl font-black tracking-tight text-white">
						Tips
					</h2>
				</div>
				<Button
					onClick={() => setDialogOpen(true)}
					data-testid="send-tip-button"
					className="rounded-xl border-white/10 bg-white/5 font-bold text-white transition-all hover:border-amber-500/30 hover:bg-amber-500/10"
				>
					Send Tip
				</Button>
			</div>

			<div className="grid gap-6 md:grid-cols-2">
				<div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8">
					<div className="flex items-center gap-2 mb-4">
						<Clock className="size-4 text-amber-400" aria-hidden="true" />
						<span className="font-jakarta text-sm font-semibold text-white/90 uppercase tracking-wider">
							Top Tippers
						</span>
					</div>
					<TopTippersLeaderboard entries={leaderboard ?? []} />
				</div>
				<div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8">
					<div className="flex items-center gap-2 mb-4">
						<Clock className="size-4 text-amber-400" aria-hidden="true" />
						<span className="font-jakarta text-sm font-semibold text-white/90 uppercase tracking-wider">
							Recent Tips
						</span>
					</div>
					<RecentTipsFeed tips={recentTips ?? []} />
				</div>
			</div>

			<SendTipDialog
				open={dialogOpen}
				creatorName={creatorName}
				onOpenChange={setDialogOpen}
				onSend={handleSend}
				isSubmitting={sendTip.isPending}
			/>
		</div>
	);
};

export default TipsTab;
