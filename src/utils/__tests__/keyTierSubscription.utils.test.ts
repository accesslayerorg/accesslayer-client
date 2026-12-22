import { describe, expect, it } from 'vitest';
import {
	isValidSubscriptionTier,
	isWithinSubscriptionRenewalWindow,
	SUBSCRIPTION_RENEWAL_WINDOW_MS,
} from '../keyTierSubscription.utils';

describe('key tier subscription utilities', () => {
	it('enables renewal from expiry through the seven-day window', () => {
		const now = Date.parse('2026-12-21T00:00:00Z');

		expect(
			isWithinSubscriptionRenewalWindow(
				new Date(now + SUBSCRIPTION_RENEWAL_WINDOW_MS).toISOString(),
				now
			)
		).toBe(true);
		expect(
			isWithinSubscriptionRenewalWindow(
				new Date(now + SUBSCRIPTION_RENEWAL_WINDOW_MS + 1).toISOString(),
				now
			)
		).toBe(false);
		expect(
			isWithinSubscriptionRenewalWindow(new Date(now - 1).toISOString(), now)
		).toBe(false);
	});

	it('rejects tiers with invalid prices or periods', () => {
		expect(
			isValidSubscriptionTier({
				id: 'supporter',
				label: 'Supporter',
				feeXlm: 3,
				periodDays: 30,
			})
		).toBe(true);
		expect(
			isValidSubscriptionTier({
				id: 'supporter',
				label: 'Supporter',
				feeXlm: Number.NaN,
				periodDays: 30,
			})
		).toBe(false);
		expect(
			isValidSubscriptionTier({
				id: 'supporter',
				label: 'Supporter',
				feeXlm: 3,
				periodDays: 0,
			})
		).toBe(false);
	});
});
