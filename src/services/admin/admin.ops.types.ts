export interface AclContract {
	address: string;
	functions: string[];
	addedAt: string;
}

export interface AclHistoryEvent {
	id: string;
	type: 'add' | 'remove' | 'update';
	address: string;
	functions?: string[];
	timestamp: string;
	admin: string;
}

export type AdminAction =
	| 'upgrade-proxy'
	| 'emergency-freeze'
	| string;

/** A single privileged action recorded by the admin API audit trail. */
export interface AuditLogEntry {
	id: string;
	/** Admin wallet or service principal that performed the action. */
	actor: string;
	/** Action identifier, e.g. `freeze-key`, `update-flag`, `resolve-report`. */
	action: string;
	/** The entity the action was applied to, when known. */
	target?: string;
	/** ISO timestamp recorded by the server when the action occurred. */
	timestamp: string;
	/** Payload before the change, when the action mutated state. */
	before?: unknown;
	/** Payload after the change, when the action mutated state. */
	after?: unknown;
}

export interface AuditLogFilters {
	actor?: string;
	action?: string;
	/** ISO timestamp (inclusive) lower bound for the entry timestamp. */
	from?: string;
	/** ISO timestamp (inclusive) upper bound for the entry timestamp. */
	to?: string;
}

export interface AuditLogPage {
	items: AuditLogEntry[];
	nextCursor: string | null;
}

export interface UpgradeProxyStatus {
	/**
	 * The current logic/implementation address the proxy points to, or null
	 * when the backend has no data yet.
	 */
	logicAddress: string | null;
	/** Whether the emergency freeze is currently active. */
	isFrozen: boolean;
}

export interface PendingUpgrade {
	id: string;
	/** The new logic address proposed for the upgrade. */
	newImplementation: string;
	/** ISO timestamp or epoch when the timelock ends and the upgrade can be executed. */
	timelockEndsAt: string | number;
	/** Current signatures collected toward the multi-sig threshold. */
	signatures: MultiSigSignature[];
	requiredSignatures: number;
	totalSigners: number;
	/** Off-chain payload signed by admin wallets before execution. */
	payload: string;
	createdAt: string;
}

export interface UpgradeHistoryEvent {
	id: string;
	/** The logic address before the upgrade. */
	previousImplementation: string;
	/** The logic address after the upgrade. */
	newImplementation: string;
	/** ISO timestamp when the upgrade was executed. */
	executedAt: string;
	/** The admin wallet that executed the upgrade. */
	admin: string;
}

export type MultiSigActionType = 'deprecate-key' | string;

export interface MultiSigSignature {
	/** The connected admin wallet that produced this signature. */
	signer: string;
	signature: string;
	signedAt: string;
}

export interface MultiSigAction {
	id: string;
	type: MultiSigActionType;
	title: string;
	description?: string;
	/** Stable payload shown to admins and signed by their connected wallet. */
	payload: string;
	/** Target contract address the action calls, when known. */
	target?: string;
	/** Contract function the action invokes. */
	function?: string;
	/** Action parameters, when known. */
	params?: unknown;
	createdAt: string;
	requiredSignatures: number;
	totalSigners: number;
	signatures: MultiSigSignature[];
	/** Present on completed actions returned by the server. */
	executedAt?: string;
}

export type TimelockActionStatus = 'pending' | 'executed' | 'cancelled';

export interface TimelockAction {
	id: string;
	type: string;
	params: unknown;
	eta: string;
	status: TimelockActionStatus;
	queuedAt?: string;
	executedAt?: string;
	cancelledAt?: string;
	cancellable: boolean;
	cancellationDeadline?: string;
}
