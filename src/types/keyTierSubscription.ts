export interface KeySubscriptionTier {
	id: string;
	label: string;
	feeXlm: number;
	periodDays: number;
}

export interface KeyTierSubscriptionStatus {
	active: boolean;
	tierId: string | null;
	expiresAt: string | null;
}
