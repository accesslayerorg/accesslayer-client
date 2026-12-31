/**
 * Upgrade-proxy state for a single creator key (#1654).
 *
 * Keys deployed behind the upgrade proxy point at a logic contract that the
 * key creator can replace. A replacement is proposed first, sits behind a
 * timelock, and can then be executed or cancelled.
 */

/** An upgrade the creator proposed that has not been executed yet. */
export interface KeyPendingUpgrade {
	/** Logic contract address the proxy will point at once executed. */
	proposedImplementation: string;
	/** ISO timestamp after which `execute_upgrade` is allowed. */
	timelockExpiry: string;
	/** ISO timestamp when the upgrade was proposed. */
	proposedAt?: string | null;
}

/** One executed implementation switch. */
export interface KeyUpgradeHistoryEntry {
	id: string;
	fromImplementation: string;
	toImplementation: string;
	/** ISO timestamp when the switch was executed. */
	executedAt: string;
	transactionHash?: string | null;
}

export interface KeyUpgradeProxyState {
	/** False for keys that are not deployed behind the upgrade proxy. */
	isProxy: boolean;
	/** Logic contract the proxy currently delegates to. */
	currentImplementation: string | null;
	pendingUpgrade: KeyPendingUpgrade | null;
	/** Executed switches, in any order. */
	history: KeyUpgradeHistoryEntry[];
}
