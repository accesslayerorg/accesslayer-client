// src/components/common/LockedPostCard.tsx
import { useRelativeTime } from '@/hooks/useRelativeTime';
import makeBlockie from 'ethereum-blockies-base64';
import { formatNumber } from '@/utils/numberFormat.utils';
import { Button } from '@/components/ui/button';
import { Lock } from 'lucide-react';
import type { Post } from '@/services/posts.service';

export interface LockedPostCardProps {
	post: Post;
	onUnlock: () => void;
}

const LockedPostCard: React.FC<LockedPostCardProps> = ({ post, onUnlock }) => {
	const timeAgo = useRelativeTime(post.timestamp);
	const avatar = post.creatorAvatar ?? makeBlockie(post.creatorId);
	const threshold = post.gateThreshold ?? 0;

	return (
		<article
			className="rounded-xl border border-white/10 bg-white/[0.02] p-5 shadow-lg relative overflow-hidden"
			data-testid="locked-post-card"
		>
			<div className="absolute inset-0 flex items-center justify-center pointer-events-none">
				<Lock className="size-8 text-white/20" aria-hidden="true" />
			</div>

			<div className="flex items-start gap-3 mb-3">
				<img
					src={avatar}
					alt=""
					className="size-9 shrink-0 rounded-full border border-white/10 opacity-50"
					aria-hidden="true"
				/>
				<div className="min-w-0 flex-1">
					<span className="text-sm font-medium text-white/60 truncate block">
						{post.creatorName ?? post.creatorId}
					</span>
					<span className="text-xs text-white/40" data-testid="post-timestamp">
						{timeAgo}
					</span>
				</div>
			</div>

			<div
				className="rounded-lg border border-white/5 bg-white/5 p-4 mb-4 blur-[6px] brightness-50"
				data-testid="locked-post-preview"
			>
				<p className="text-white/60 leading-relaxed" data-testid="locked-post-text">
					{post.text}
				</p>
			</div>

			<div className="flex items-center justify-between mb-4">
				<div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1">
					<Lock className="size-3.5 text-amber-400" aria-hidden="true" />
					<span className="text-xs font-semibold text-amber-300" data-testid="min-holding-chip">
						Min {formatNumber(threshold)} keys to unlock
					</span>
				</div>
			</div>

			<Button
				onClick={onUnlock}
				className="w-full rounded-xl border-amber-500/30 bg-amber-500/10 font-bold text-amber-400 transition-all hover:border-amber-500 hover:bg-amber-500/20"
				data-testid="unlock-post-button"
			>
				Unlock post — buy keys
			</Button>
		</article>
	);
};

export default LockedPostCard;
