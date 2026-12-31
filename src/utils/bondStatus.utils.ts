import { formatStroops } from '@/utils/treasury.utils';

/** Slashed share of the deposit above which the warning banner is shown. */
export const BOND_SLASH_WARNING_THRESHOLD_PERCENT = 50;

export interface BondSlashRecord {
	id: string;
	/** ISO timestamp of the slash. */
	slashedAt: string;
	/** Slash size in basis points of the deposited bond. */
	slashBps: number;
	/** Slashed amount in stroops (integer string). */
	slashedAmountStroops: string;
	reason: string;
	/** Governance proposal that authorised the slash, if any. */
	proposalId?: string | null;
}

/** Response of GET /keys/:id/bond-status. Amounts are stroop integer strings. */
export interface BondStatusResponse {
	keyId: string;
	depositedStroops: string;
	slashedStroops: string;
	slashHistory: BondSlashRecord[];
}

export interface BondSummary {
	deposited: bigint;
	slashed: bigint;
	releasable: bigint;
	/** True when slashed is strictly greater than 50% of deposited. */
	exceedsWarningThreshold: boolean;
}

function toBigInt(value: string | undefined): bigint {
	try {
		return value && /^\d+$/.test(value) ? BigInt(value) : 0n;
	} catch {
		return 0n;
	}
}

/** Releasable = deposited - slashed (never negative). */
export function summarizeBond(status: BondStatusResponse): BondSummary {
	const deposited = toBigInt(status.depositedStroops);
	const slashed = toBigInt(status.slashedStroops);
	const releasable = deposited > slashed ? deposited - slashed : 0n;
	return {
		deposited,
		slashed,
		releasable,
		exceedsWarningThreshold:
			deposited > 0n &&
			slashed * 100n >
				deposited * BigInt(BOND_SLASH_WARNING_THRESHOLD_PERCENT),
	};
}

export function formatBondAmount(value: bigint | string): string {
	return formatStroops(value);
}

export function formatSlashBps(bps: number): string {
	return `${(bps / 100).toFixed(2)}%`;
}

export function getGovernanceProposalPath(proposalId: string): string {
	return `/governance/${encodeURIComponent(proposalId)}`;
}
