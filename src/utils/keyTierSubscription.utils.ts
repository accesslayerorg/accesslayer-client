import type { KeySubscriptionTier } from '@/types/keyTierSubscription';

export const SUBSCRIPTION_RENEWAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function isValidSubscriptionTier(tier: KeySubscriptionTier): boolean {
	return (
		Boolean(tier.id.trim()) &&
		Boolean(tier.label.trim()) &&
		Number.isFinite(tier.feeXlm) &&
		tier.feeXlm >= 0 &&
		Number.isInteger(tier.periodDays) &&
		tier.periodDays > 0
	);
}

export function isWithinSubscriptionRenewalWindow(
	expiresAt: string,
	now: number = Date.now()
): boolean {
	const expiry = Date.parse(expiresAt);
	return (
		Number.isFinite(expiry) &&
		expiry >= now &&
		expiry - now <= SUBSCRIPTION_RENEWAL_WINDOW_MS
	);
}
