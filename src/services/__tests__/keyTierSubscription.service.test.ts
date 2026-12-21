import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.service';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: vi.fn(),
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (error: unknown): boolean =>
			error !== null &&
			typeof error === 'object' &&
			(error as Record<string, unknown>).isAxiosError === true,
	},
}));

import { keyTierSubscriptionService } from '../keyTierSubscription.service';

describe('key tier subscription service', () => {
	beforeEach(() => {
		mockGet.mockReset();
	});

	it('fetches status for the encoded key and wallet', async () => {
		const status = {
			active: true,
			tierId: 'supporter',
			expiresAt: '2027-01-21T00:00:00Z',
		};
		mockGet.mockResolvedValueOnce({ data: { success: true, data: status } });

		await expect(
			keyTierSubscriptionService.getStatus('key / one', 'wallet / one')
		).resolves.toEqual(status);
		expect(mockGet).toHaveBeenCalledWith(
			'/keys/key%20%2F%20one/subscriptions/wallet%20%2F%20one'
		);
	});

	it('rejects an active status without a valid expiry', async () => {
		mockGet.mockResolvedValueOnce({
			data: {
				success: true,
				data: { active: true, tierId: 'supporter', expiresAt: 'invalid' },
			},
		});

		await expect(
			keyTierSubscriptionService.getStatus('key-1', 'wallet-1')
		).rejects.toThrow(ApiError);
	});
});
