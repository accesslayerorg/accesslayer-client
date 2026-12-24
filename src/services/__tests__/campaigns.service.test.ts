import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError } from '../api.service';
import { campaignsService } from '../campaigns.service';
import type { Campaign } from '@/utils/campaign.utils';

const WALLET = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

const CAMPAIGN: Campaign = {
	id: 'camp-1',
	name: 'Season 4: Creator Cup',
	creatorId: 'creator-1',
	keyName: 'NOVA',
	criteria: { type: 'trade_volume', target: 5000 },
	rewardPoolXlm: 10_000,
	startsAt: '2026-12-01T00:00:00.000Z',
	endsAt: '2027-01-15T00:00:00.000Z',
	walletProgress: 2750,
	claimed: false,
};

beforeEach(() => {
	mockGet.mockReset();
});

describe('campaignsService.getActiveCampaigns', () => {
	it('fetches active campaigns without a wallet param when signed out', async () => {
		mockGet.mockResolvedValueOnce(ok([CAMPAIGN]));

		await expect(campaignsService.getActiveCampaigns()).resolves.toEqual([
			CAMPAIGN,
		]);
		expect(mockGet).toHaveBeenCalledWith('/campaigns/active', {
			params: undefined,
		});
	});

	it('scopes the request to the wallet and unwraps a campaigns envelope', async () => {
		mockGet.mockResolvedValueOnce(ok({ campaigns: [CAMPAIGN] }));

		await expect(campaignsService.getActiveCampaigns(WALLET)).resolves.toEqual([
			CAMPAIGN,
		]);
		expect(mockGet).toHaveBeenCalledWith('/campaigns/active', {
			params: { wallet: WALLET },
		});
	});

	it('returns an empty list for empty or malformed payloads', async () => {
		mockGet
			.mockResolvedValueOnce(ok(null))
			.mockResolvedValueOnce(ok({ campaigns: 'not-a-list' }));

		await expect(campaignsService.getActiveCampaigns(WALLET)).resolves.toEqual(
			[]
		);
		await expect(campaignsService.getActiveCampaigns(WALLET)).resolves.toEqual(
			[]
		);
	});

	it('throws ApiError when loading active campaigns fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Campaign indexer down'));

		await expect(
			campaignsService.getActiveCampaigns(WALLET)
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 503,
			message: 'Campaign indexer down',
		});
	});
});

describe('campaignsService.getCampaigns', () => {
	it('fetches every campaign without a wallet param when signed out', async () => {
		mockGet.mockResolvedValueOnce(ok([CAMPAIGN]));

		await expect(campaignsService.getCampaigns()).resolves.toEqual([CAMPAIGN]);
		expect(mockGet).toHaveBeenCalledWith('/campaigns', { params: undefined });
	});

	it('returns wallet progress and claim status from the wallet-scoped list', async () => {
		const claimed: Campaign = { ...CAMPAIGN, id: 'camp-2', claimed: true };
		mockGet.mockResolvedValueOnce(ok({ campaigns: [CAMPAIGN, claimed] }));

		await expect(campaignsService.getCampaigns(WALLET)).resolves.toEqual([
			CAMPAIGN,
			claimed,
		]);
		expect(mockGet).toHaveBeenCalledWith('/campaigns', {
			params: { wallet: WALLET },
		});
	});

	it('returns an empty list when no campaigns exist', async () => {
		mockGet.mockResolvedValueOnce(ok([]));

		await expect(campaignsService.getCampaigns(WALLET)).resolves.toEqual([]);
	});

	it('throws ApiError when loading campaigns fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Campaigns failed'));

		const error = await campaignsService
			.getCampaigns(WALLET)
			.catch((err: unknown) => err);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 500, message: 'Campaigns failed' });
	});
});
