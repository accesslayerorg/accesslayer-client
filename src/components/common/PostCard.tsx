// src/components/common/PostCard.tsx
import { useRelativeTime } from '@/hooks/useRelativeTime';
import { formatNumber } from '@/utils/numberFormat.utils';
import makeBlockie from 'ethereum-blockies-base64';
import type { Post } from '@/services/posts.service';

export interface PostCardProps {
	post: Post;
}

const PostCard: React.FC<PostCardProps> = ({ post }) => {
	const timeAgo = useRelativeTime(post.timestamp);
	const avatar = post.creatorAvatar ?? makeBlockie(post.creatorId);
	const totalReactions = post.reactions.reduce(
		(sum, r) => sum + r.count,
		0
	);

	return (
		<article
			className="rounded-xl border border-white/10 bg-white/[0.02] p-5 shadow-lg"
			data-testid="post-card"
		>
			<div className="flex items-start gap-3 mb-3">
				<img
					src={avatar}
					alt=""
					className="size-9 shrink-0 rounded-full border border-white/10"
					aria-hidden="true"
				/>
				<div className="min-w-0 flex-1">
					<span className="text-sm font-medium text-white truncate block">
						{post.creatorName ?? post.creatorId}
					</span>
					<span className="text-xs text-white/50" data-testid="post-timestamp">
						{timeAgo}
					</span>
				</div>
			</div>

			<p className="text-white/90 leading-relaxed mb-4" data-testid="post-text">
				{post.text}
			</p>

			{post.mediaUrl && (
				<div
					className="mt-3 rounded-xl border border-white/10 bg-white/5 overflow-hidden"
					data-testid="post-media"
				>
					{post.mediaType === 'video' ? (
						<video
							src={post.mediaUrl}
							className="w-full h-48 object-cover"
							poster={post.mediaUrl}
							aria-label="Post media"
						/>
					) : (
						<img
							src={post.mediaUrl}
							alt="Post media"
							className="w-full h-48 object-cover"
							loading="lazy"
						/>
					)}
				</div>
			)}

			{post.reactions.length > 0 && (
				<div className="mt-4 flex flex-wrap items-center gap-2" data-testid="post-reactions">
					{post.reactions.map(reaction => (
						<button
							key={reaction.type}
							type="button"
							className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
							aria-label={`React ${reaction.type} (${reaction.count})`}
							data-testid="post-reaction"
						>
							<span className="text-xs" aria-hidden="true">
								{reaction.type === 'like' ? '❤️' : '👍'}
							</span>
							<span>{reaction.type}</span>
							<span className="font-semibold text-white">
								{formatNumber(reaction.count)}
							</span>
						</button>
					))}
					<span className="ml-auto text-xs text-white/40" data-testid="post-reaction-total">
						{formatNumber(totalReactions)} reactions
					</span>
				</div>
			)}
		</article>
	);
};

export default PostCard;
