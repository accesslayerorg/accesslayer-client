export interface AirdropEligibilityFields {
	/** Explicit backend eligibility flag. Takes precedence when present. */
	eligible?: boolean;
	/** Wallet's balance of the creator key at the holder snapshot. */
	snapshotBalance?: number | string | null;
	/** Minimum balance required at the snapshot. Defaults to 1. */
	minBalance?: number | string | null;
	/** Connected wallet's allocated share of the airdrop. */
	userAllocation: number;
	/** Explicit claimable amount when it differs from the allocation. */
	claimableAmount?: number | null;
}

export interface AirdropExpiryFields {
	/** ISO timestamp after which the airdrop can no longer be claimed. */
	expiresAt?: string | null;
	/** Explicit backend expiry flag. */
	expired?: boolean;
}

export interface AirdropClaimStateFields
	extends AirdropEligibilityFields,
		AirdropExpiryFields {
	claimed: boolean;
}

function toFiniteNumber(
	value: number | string | null | undefined
): number | null {
	if (value === null || value === undefined || value === '') return null;
	const numeric = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(numeric) ? numeric : null;
}

/**
 * Checks eligibility against the wallet's balance at the holder snapshot.
 *
 * An explicit `eligible` flag from the backend takes precedence. Otherwise the
 * snapshot balance must be positive and at least `minBalance` (default 1).
 * Older payloads without a snapshot balance fall back to a positive
 * allocation.
 */
export function isAirdropEligible(airdrop: AirdropEligibilityFields): boolean {
	if (typeof airdrop.eligible === 'boolean') {
		return airdrop.eligible;
	}

	const balance = toFiniteNumber(airdrop.snapshotBalance);
	if (balance !== null) {
		const min = toFiniteNumber(airdrop.minBalance);
		const required = min !== null && min > 0 ? min : 1;
		return balance > 0 && balance >= required;
	}

	const allocation = toFiniteNumber(airdrop.userAllocation);
	return allocation !== null && allocation > 0;
}

/** Returns the claimable amount in XLM, never negative or NaN. */
export function getClaimableAmount(
	airdrop: Pick<AirdropEligibilityFields, 'claimableAmount' | 'userAllocation'>
): number {
	const amount =
		toFiniteNumber(airdrop.claimableAmount) ??
		toFiniteNumber(airdrop.userAllocation) ??
		0;
	return amount > 0 ? amount : 0;
}

/** True when the airdrop's claim window has closed. */
export function isAirdropExpired(
	airdrop: AirdropExpiryFields,
	nowMs: number = Date.now()
): boolean {
	if (airdrop.expired === true) return true;
	if (!airdrop.expiresAt) return false;
	const expiry = Date.parse(airdrop.expiresAt);
	if (Number.isNaN(expiry)) return false;
	return expiry <= nowMs;
}

/** True when the claim action should be available for this airdrop. */
export function isAirdropClaimable(
	airdrop: AirdropClaimStateFields,
	nowMs: number = Date.now()
): boolean {
	return (
		!airdrop.claimed &&
		isAirdropEligible(airdrop) &&
		!isAirdropExpired(airdrop, nowMs)
	);
}
