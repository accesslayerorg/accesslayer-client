import { StrKey } from '@stellar/stellar-sdk';
import type {
	KeyPendingUpgrade,
	KeyUpgradeHistoryEntry,
} from '@/types/keyUpgradeProxy';

export const PROPOSE_UPGRADE_FUNCTION = 'propose_upgrade';
export const CANCEL_UPGRADE_FUNCTION = 'cancel_upgrade';
export const EXECUTE_UPGRADE_FUNCTION = 'execute_upgrade';

/** Milliseconds left on the pending upgrade's timelock, never negative. */
export function getUpgradeTimelockRemainingMs(
	pending: Pick<KeyPendingUpgrade, 'timelockExpiry'> | null | undefined,
	now: number
): number {
	if (!pending) return 0;
	const expiry = Date.parse(pending.timelockExpiry);
	if (Number.isNaN(expiry)) return Number.POSITIVE_INFINITY;
	return Math.max(0, expiry - now);
}

/**
 * True once the timelock has fully elapsed. An unparseable expiry never
 * unlocks, so a bad payload cannot enable the Execute button.
 */
export function isUpgradeTimelockElapsed(
	pending: Pick<KeyPendingUpgrade, 'timelockExpiry'> | null | undefined,
	now: number
): boolean {
	return Boolean(pending) && getUpgradeTimelockRemainingMs(pending, now) === 0;
}

/** Executed switches, newest first. Entries with a bad date sort last. */
export function sortUpgradeHistoryNewestFirst(
	history: readonly KeyUpgradeHistoryEntry[] | null | undefined
): KeyUpgradeHistoryEntry[] {
	const time = (entry: KeyUpgradeHistoryEntry) => {
		const parsed = Date.parse(entry.executedAt);
		return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
	};
	return [...(history ?? [])].sort((a, b) => time(b) - time(a));
}

export type ImplementationAddressError =
	| 'required'
	| 'invalid'
	| 'same-as-current';

/** Validates a proposed implementation: a Soroban contract (C…) strkey. */
export function validateImplementationAddress(
	value: string,
	currentImplementation: string | null | undefined
): ImplementationAddressError | null {
	const address = value.trim();
	if (!address) return 'required';
	if (!StrKey.isValidContract(address)) return 'invalid';
	if (currentImplementation && address === currentImplementation) {
		return 'same-as-current';
	}
	return null;
}

export const IMPLEMENTATION_ADDRESS_ERROR_MESSAGES: Record<
	ImplementationAddressError,
	string
> = {
	required: 'Enter the new implementation contract address.',
	invalid: 'Enter a valid Soroban contract address (starts with C).',
	'same-as-current': 'This is already the current implementation.',
};
