/**
 * Governance proposal types for Access Layer (#826, #922).
 *
 * A proposal is an on-chain governance action tied to a creator key.
 * Each proposal carries its own quorum configuration and participation
 * metrics so the frontend can render a quorum indicator per-card.
 */

/** Current status of a governance proposal. */
export type ProposalStatus =
	| 'active'
	| 'closed'
	| 'passed'
	| 'rejected'
	| 'failed'
	| 'executed'
	| 'cancelled';

export type ProposalOutcome = 'passed' | 'failed' | 'quorum_not_met';

/** A single selectable option on an on-chain proposal. */
export interface ProposalOption {
	label: string;
	weight: number;
}

/** A single vote cast on a proposal. */
export interface Vote {
	id?: string;
	voter: string;
	/** Weight of the vote (number of keys held * multiplier). */
	weight: number;
	/** 'for' | 'against' | 'abstain' */
	direction: 'for' | 'against' | 'abstain';
	timestamp: string;
}

/** One page of the proposal vote history feed. */
export interface ProposalVotesPage {
	votes: Vote[];
	nextCursor: string | null;
}

/**
 * Governance proposal fetched from the backend API.
 *
 * Fields `quorumBps`, `totalCirculatingSupply`, and `totalVotingWeight`
 * are required for quorum computation (issue #826).
 */
export interface Proposal {
	id: string;
	creatorId: string;
	title: string;
	description: string;
	status: ProposalStatus;
	/** On-chain option set. Falls back to For / Against / Abstain when absent. */
	options?: ProposalOption[];
	outcome?: ProposalOutcome | null;
	/** Quorum threshold in basis points (e.g. 4000 = 40%). */
	quorumBps: number;
	eligibleVotingWeight?: number;
	/** Total circulating supply of the creator key. */
	totalCirculatingSupply: number;
	/** Current total voting weight across all votes. */
	totalVotingWeight: number;
	/** Stellar address of the creator key owner (required for on-chain reads). */
	creatorAddress?: string;
	/** On-chain poll ID (required to read snapshots and cast votes). */
	pollId?: number;
	/** Ledger the snapshot was captured at, when known. */
	snapshotLedger?: number;
	/** Timestamp the proposal closed, when known. */
	closedAt?: string;
	/** Timestamp when voting began. */
	startDate: string;
	/** Timestamp when voting ends. */
	endDate: string;
	/** Aggregate for-votes weight. */
	forVotes: number;
	/** Aggregate against-votes weight. */
	againstVotes: number;
	/** Aggregate abstain weight. */
	abstainVotes: number;
	/** Optional protocol parameter name targeted by this proposal (#1126). */
	paramName?: string;
	/** Previous protocol parameter value before execution (#1126). */
	oldValue?: string | number;
	/** Proposed or executed new protocol parameter value (#1126). */
	newValue?: string | number;
	/** ISO timestamp (or ms epoch) when the timelock expires and the proposal can be executed (#1243). */
	timelockExpiresAt?: string;
}

/** Outcome filter for the governance voted history page. */
export type VotedHistoryOutcomeFilter = 'all' | 'passed' | 'failed' | 'pending';

/** Display state of a proposal's final outcome for voted history entries. */
export type VotedHistoryOutcome = 'passed' | 'failed' | 'pending';

/** Whether the connected wallet voted on the winning side of a proposal. */
export type VotedHistoryWinState = 'won' | 'lost' | 'pending';

/** A single entry in the governance voted history page. */
export interface VotedHistoryEntry {
	/** Proposal the wallet voted on. */
	proposal: Proposal;
	/** Vote cast by the connected wallet. */
	vote: Vote;
	/** Vote choice as displayed in the UI. */
	choice: 'for' | 'against' | 'abstain';
	/** Weight used for the wallet's vote. */
	weight: number;
	/** Normalized final outcome chip state. */
	outcome: VotedHistoryOutcome;
	/** Whether the wallet voted on the winning side. */
	winState: VotedHistoryWinState;
}

/** Props accepted by the QuorumIndicator component. */
export interface QuorumIndicatorProps {
	/** Quorum threshold in basis points. */
	quorumBps: number;
	/** Current total voting weight. */
	totalVotingWeight: number;
	/** Total circulating supply of the key. */
	totalCirculatingSupply: number;
	/** Optional extra class names. */
	className?: string;
}

/** Props accepted by the VotedHistory component. */
export interface VotedHistoryProps {
	/** Entries to display after filtering. */
	entries: VotedHistoryEntry[];
	/** Currently selected outcome filter. */
	filter: VotedHistoryOutcomeFilter;
	/** Called when the outcome filter changes. */
	onFilterChange: (filter: VotedHistoryOutcomeFilter) => void;
	/** Optional extra class names. */
	className?: string;
}

export interface CreateProposalPayload {
	title: string;
	description: string;
	endDate: string;
}

export type CreateProposalInput = CreateProposalPayload;

// ── Governance audit feed (#1351) ─────────────────────────────────────────

/** Privileged protocol actions surfaced in the public governance audit feed. */
export type GovernanceEventType =
	| 'admin_transfer_proposed'
	| 'admin_transfer_accepted'
	| 'admin_transfer_cancelled'
	| 'config_change'
	| 'pause'
	| 'unpause'
	| 'upgrade';

/** A single privileged change recorded on-chain. */
export interface GovernanceEvent {
	id: string;
	type: GovernanceEventType;
	/** Account that performed the action. */
	actor: string;
	/** Account or setting the action applied to, when there is one. */
	target: string | null;
	/** ISO timestamp of the ledger close. */
	timestamp: string;
	/** Transaction hash, used for the explorer link and copy action. */
	txHash: string | null;
	/** Optional human-readable detail, e.g. `fee_bps: 100 → 150`. */
	details: string | null;
}

/** One cursor page of governance events. */
export interface GovernanceEventsPage {
	items: GovernanceEvent[];
	nextCursor: string | null;
}

/** Current protocol admin and any admin transfer awaiting acceptance. */
export interface GovernanceAdminState {
	currentAdmin: string;
	pendingAdmin: string | null;
	/** ISO timestamp after which the pending transfer can no longer be accepted. */
	pendingExpiresAt: string | null;
}
