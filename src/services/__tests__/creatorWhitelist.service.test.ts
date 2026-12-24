import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: vi.fn(),
			post: mockPost,
			delete: vi.fn(),
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (error: unknown) =>
			error !== null &&
			typeof error === 'object' &&
			(error as Record<string, unknown>).isAxiosError === true,
	},
}));

import { creatorWhitelistService } from '@/services/creatorWhitelist.service';

describe('creatorWhitelistService.applyForWhitelistAccess (#1591)', () => {
	beforeEach(() => {
		mockPost.mockReset();
	});

	it('posts the wallet address and message to the whitelist apply endpoint', async () => {
		mockPost.mockResolvedValue({ data: { success: true, data: undefined } });

		await creatorWhitelistService.applyForWhitelistAccess('key-1', {
			walletAddress: 'GABC123',
			message: 'Please let me in',
		});

		expect(mockPost).toHaveBeenCalledWith('/keys/key-1/whitelist/apply', {
			walletAddress: 'GABC123',
			message: 'Please let me in',
		});
	});

	it('sends an empty message when the optional message is omitted', async () => {
		mockPost.mockResolvedValue({ data: { success: true, data: undefined } });

		await creatorWhitelistService.applyForWhitelistAccess('key-1', {
			walletAddress: 'GABC123',
		});

		expect(mockPost).toHaveBeenCalledWith('/keys/key-1/whitelist/apply', {
			walletAddress: 'GABC123',
			message: '',
		});
	});

	it('normalizes API errors for the caller', async () => {
		mockPost.mockRejectedValue({
			isAxiosError: true,
			response: {
				status: 409,
				data: { success: false, message: 'Application already exists' },
			},
			message: 'Application already exists',
		});

		await expect(
			creatorWhitelistService.applyForWhitelistAccess('key-1', {
				walletAddress: 'GABC123',
			})
		).rejects.toMatchObject({
			status: 409,
			message: 'Application already exists',
		});
	});
});
