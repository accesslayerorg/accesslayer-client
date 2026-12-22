/**
 * Transfer restriction metadata for a creator key (#1674).
 *
 * The field names match the API and contract responses so the badge tooltip
 * and creator admin panel can show the values without renaming them.
 */
export interface TransferRestrictionMetadata {
	/** Whether transfers are limited to approved allowlist wallets. */
	allowlist_enabled: boolean;
	/** Number of wallets currently on the transfer allowlist. */
	allowlist_size: number;
	/** Minimum seconds a key must be held before it can be transferred. */
	transfer_lock_seconds: number;
}

/** Returns true only when at least one transfer restriction is active. */
export function isTransferRestricted(
	metadata?: Partial<TransferRestrictionMetadata> | null
): boolean {
	if (!metadata) return false;
	const lockSeconds = Number(metadata.transfer_lock_seconds ?? 0);
	return Boolean(metadata.allowlist_enabled) || lockSeconds > 0;
}

/** Normalises partial restriction metadata into complete safe numbers. */
export function normalizeTransferRestrictionMetadata(
	metadata?: Partial<TransferRestrictionMetadata> | null
): TransferRestrictionMetadata {
	const lockSeconds = Number(metadata?.transfer_lock_seconds ?? 0);
	const allowlistSize = Number(metadata?.allowlist_size ?? 0);
	return {
		allowlist_enabled: Boolean(metadata?.allowlist_enabled),
		allowlist_size:
			Number.isFinite(allowlistSize) && allowlistSize > 0
				? Math.floor(allowlistSize)
				: 0,
		transfer_lock_seconds:
			Number.isFinite(lockSeconds) && lockSeconds > 0
				? Math.floor(lockSeconds)
				: 0,
	};
}
