import { BaseApiService, type APIResponse } from './api.service';
import type { KeyTierSubscriptionStatus } from '@/types/keyTierSubscription';

class KeyTierSubscriptionService extends BaseApiService {
	async getStatus(
		keyId: string,
		walletAddress: string
	): Promise<KeyTierSubscriptionStatus> {
		try {
			const response = await this.api.get<
				APIResponse<KeyTierSubscriptionStatus>
			>(
				`/keys/${encodeURIComponent(keyId)}/subscriptions/${encodeURIComponent(walletAddress)}`
			);
			const status = response.data.data;

			if (
				!status ||
				typeof status.active !== 'boolean' ||
				(status.active &&
					(typeof status.tierId !== 'string' ||
						typeof status.expiresAt !== 'string' ||
						!Number.isFinite(Date.parse(status.expiresAt))))
			) {
				throw new Error('Received an invalid key subscription status.');
			}

			return status;
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const keyTierSubscriptionService = new KeyTierSubscriptionService();
