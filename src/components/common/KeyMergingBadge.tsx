import { Link } from 'react-router';
import { GitMerge } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useKeyMergeForKey } from '@/hooks/useKeyMerge';
import { isMergeActive } from '@/utils/keyMerge.utils';
import type { KeyMerge } from '@/types/keyMerge';

export interface KeyMergingBadgeProps {
	keyId: string;
	/** Optional pre-fetched merge record; skips the query when supplied. */
	merge?: KeyMerge | null;
	className?: string;
}

/**
 * "Merging" badge shown on both source key profiles (#1648). Links to the
 * merged key so holders can follow the migration.
 */
export default function KeyMergingBadge({
	keyId,
	merge: providedMerge,
	className,
}: KeyMergingBadgeProps) {
	const query = useKeyMergeForKey(
		providedMerge ? '' : keyId,
		!providedMerge
	);
	const merge = providedMerge ?? query.data ?? null;

	if (!merge || !isMergeActive(merge)) return null;

	const mergedLabel = merge.mergedKeyName ?? merge.mergedKeyId;

	return (
		<Link
			to={`/creator/${merge.mergedKeyId}`}
			data-testid="key-merging-badge"
			data-merged-key-id={merge.mergedKeyId}
			aria-label={`Merging into ${mergedLabel}`}
			className={cn(
				'inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-400/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition-colors hover:border-sky-300/60 hover:bg-sky-400/25',
				className
			)}
		>
			<GitMerge className="size-3.5 shrink-0" aria-hidden="true" />
			<span>Merging</span>
			<span className="font-semibold text-white/70">
				&rarr; {mergedLabel}
			</span>
		</Link>
	);
}
