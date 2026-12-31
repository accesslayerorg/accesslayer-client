/**
 * A single approved contract address permitted to call the price oracle.
 */
export interface OracleCaller {
	address: string;
	/** ISO timestamp recorded by the server when the caller was approved. */
	addedAt?: string;
}

/** Current protocol treasury state. Monetary values are exact Stellar stroops. */
export interface TreasuryBalance {
	accumulatedFeesStroops: string;
	updatedAt?: string;
}

export interface TreasuryDistributionRecipient {
	address: string;
	amountStroops: string;
}

export interface TreasuryDistribution {
	id: string;
	epoch: number;
	totalDistributedStroops: string;
	recipients: TreasuryDistributionRecipient[];
	distributedAt: string;
	transactionHash: string;
}

export interface TreasuryFeeCollectedEvent {
	id: string;
	creatorAddress: string;
	traderAddress: string;
	amountStroops: string;
	collectedAt: string;
	transactionHash: string;
}

export interface TreasuryDistributionInput {
	admin: string;
	totalAmountStroops: string;
	recipients: TreasuryDistributionRecipient[];
}

export interface TreasuryDistributionSubmission {
	epoch: number;
	transactionHash: string;
}

/** Per-source fee breakdown used for the treasury donut chart. */
export interface TreasuryFeeSourceBreakdown {
	source: string;
	amountStroops: string;
	/** Percentage share of total, 0–100. */
	percentage: number;
}

/** A single allocation record (single-destination fund allocation). */
export interface TreasuryAllocation {
	id: string;
	destinationAddress: string;
	amountStroops: string;
	purpose: string;
	allocatedAt: string;
	transactionHash: string;
	admin: string;
}

export interface TreasuryAllocationsPage {
	items: TreasuryAllocation[];
	nextCursor: string | null;
}

export interface AllocateFundsInput {
	admin: string;
	destinationAddress: string;
	amountStroops: string;
	purpose: string;
}

