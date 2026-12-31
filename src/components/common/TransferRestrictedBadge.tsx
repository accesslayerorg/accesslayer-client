import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';
import {
	isTransferRestricted,
	normalizeTransferRestrictionMetadata,
	type TransferRestrictionMetadata,
} from '@/types/transferRestriction';

export interface TransferRestrictedBadgeProps {
	/** Restriction metadata for the key. */
	metadata?: Partial<TransferRestrictionMetadata> | null;
	/** Direct overrides, mainly for callers that already hold the raw fields. */
	allowlist_enabled?: boolean;
	allowlist_size?: number;
	transfer_lock_seconds?: number;
	className?: string;
}

/**
 * "Transfer Restricted" badge for the key profile header (#1674).
 *
 * Renders nothing unless `allowlist_enabled` is true or
 * `transfer_lock_seconds` is greater than zero. The tooltip shows the
 * current allowlist size and transfer lock duration.
 */
export const TransferRestrictedBadge: React.FC<
	TransferRestrictedBadgeProps
> = ({
	metadata,
	allowlist_enabled,
	allowlist_size,
	transfer_lock_seconds,
	className,
}) => {
	const resolved = normalizeTransferRestrictionMetadata({
		allowlist_enabled: allowlist_enabled ?? metadata?.allowlist_enabled,
		allowlist_size: allowlist_size ?? metadata?.allowlist_size,
		transfer_lock_seconds:
			transfer_lock_seconds ?? metadata?.transfer_lock_seconds,
	});

	if (!isTransferRestricted(resolved)) return null;

	const walletLabel = resolved.allowlist_size === 1 ? 'wallet' : 'wallets';

	return (
		<Tooltip
			content={
				<div
					data-testid="transfer-restricted-tooltip"
					className="space-y-1 text-left"
				>
					<p className="font-semibold text-white">
						Transfer restrictions are active
					</p>
					<p>Allowlist size: {resolved.allowlist_size}</p>
					<p>
						Transfer lock: {resolved.transfer_lock_seconds}{' '}
						{resolved.transfer_lock_seconds === 1 ? 'second' : 'seconds'}
					</p>
				</div>
			}
		>
			<span
				data-testid="transfer-restricted-badge"
				title={`Transfer Restricted — allowlist size: ${resolved.allowlist_size} ${walletLabel}, transfer lock: ${resolved.transfer_lock_seconds} seconds`}
				className={cn(
					'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-400/10 px-2.5 py-1 text-xs font-semibold text-rose-300 backdrop-blur-sm',
					className
				)}
			>
				<ShieldAlert
					className="size-3 text-rose-400 shrink-0"
					aria-hidden="true"
				/>
				<span>Transfer Restricted</span>
			</span>
		</Tooltip>
	);
};

export default TransferRestrictedBadge;
