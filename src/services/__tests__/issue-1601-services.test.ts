import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost, mockPatch, mockDelete } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
	mockPatch: vi.fn(),
	mockDelete: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
			patch: mockPatch,
			delete: mockDelete,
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

vi.mock('@/services/course.service', () => ({
	courseService: { getCourses: vi.fn() },
}));
vi.mock('@/services/leaderboard.service', () => ({
	leaderboardService: { getRatingsLeaderboard: vi.fn().mockResolvedValue([]) },
}));

import { courseService } from '@/services/course.service';
import { creatorProfileService } from '../creatorProfile.service';
import { issuerVerificationService } from '../issuerVerification.service';
import { keyFactoryService } from '../keyFactory.service';
import {
	createTrigger,
	fetchTriggers,
	removeTrigger,
} from '../holdingTriggers.service';
import { earlyIncentiveService } from '../earlyIncentive.service';
import { keySocialFeedService } from '../keySocialFeed.service';
import { sessionService } from '../session.service';
import { milestoneRewardsService } from '../milestoneRewards.service';
import { ApiError } from '../api.service';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { message } },
		message,
	};
}

describe('issue 1601 API services', () => {
	beforeEach(() => {
		mockGet.mockReset();
		mockPost.mockReset();
		mockPatch.mockReset();
		mockDelete.mockReset();
		vi.mocked(courseService.getCourses).mockReset();
	});

	it('builds a creator profile and throws when the creator has no keys', async () => {
		vi.mocked(courseService.getCourses).mockResolvedValueOnce([
			{
				id: 'k1',
				title: 'Alpha',
				instructorId: 'GCREATOR',
				price: 1,
			} as never,
		]);
		const profile = await creatorProfileService.getCreatorPublicProfile('GCREATOR');
		expect(profile.keys.length).toBe(1);

		vi.mocked(courseService.getCourses).mockResolvedValueOnce([]);
		await expect(
			creatorProfileService.getCreatorPublicProfile('GMISSING')
		).rejects.toMatchObject({ status: 404 });
	});

	it('normalizes issuer verification and surfaces request failures', async () => {
		mockGet.mockResolvedValueOnce(ok({ tier: 'tier2', verified: true }));
		await expect(
			issuerVerificationService.getIssuerVerification('GWALLET')
		).resolves.toMatchObject({ tier: 'enhanced', verified: true });
		expect(mockGet).toHaveBeenCalledWith('/issuers/GWALLET/verification');

		mockGet.mockRejectedValueOnce(axiosError(500, 'boom'));
		await expect(
			issuerVerificationService.getIssuerVerification('GWALLET')
		).rejects.toBeInstanceOf(ApiError);
	});

	it('deploys a key and polls deployment status', async () => {
		mockPost.mockResolvedValueOnce(
			ok({ keyId: 'k1', transactionHash: 'abc', status: 'submitted' })
		);
		await expect(
			keyFactoryService.deployCreatorKey({
				deployer: 'GDEP',
				draft: {} as never,
				whitelist: [],
			})
		).resolves.toMatchObject({ keyId: 'k1' });
		expect(mockPost).toHaveBeenCalledWith('/keys/deploy', expect.any(Object));

		mockGet.mockResolvedValueOnce(ok(null));
		await expect(keyFactoryService.getDeploymentStatus('k1')).resolves.toBeNull();
	});

	it('creates, lists, and removes holding triggers', async () => {
		mockPost.mockResolvedValueOnce({ data: { id: 't1' } });
		await createTrigger(
			{ holdingId: 'h1', type: 'take-profit', triggerPrice: 12 },
			'GW',
			{} as never
		);
		expect(mockPost).toHaveBeenCalledWith('/holdings/h1/triggers', {
			holdingId: 'h1',
			type: 'take-profit',
			triggerPrice: 12,
		});

		mockGet.mockResolvedValueOnce({ data: [] });
		await expect(fetchTriggers('h1')).resolves.toEqual([]);

		mockDelete.mockRejectedValueOnce(new Error('offline'));
		await expect(removeTrigger('t1', {} as never)).rejects.toThrow('offline');
	});

	it('normalizes early incentive aliases and empty payloads', async () => {
		mockGet.mockResolvedValueOnce(ok({ bonus_bps: '250', slots_remaining: 3 }));
		await expect(earlyIncentiveService.getEarlyIncentive('k1')).resolves.toMatchObject({
			bonusBps: 250,
			slotsRemaining: 3,
			configured: true,
		});

		mockGet.mockResolvedValueOnce(ok(null));
		await expect(earlyIncentiveService.getEarlyIncentive('k1')).resolves.toMatchObject({
			bonusBps: 0,
			configured: false,
		});
	});

	it('loads a feed page and rejects malformed create failures', async () => {
		mockGet.mockResolvedValueOnce(ok({ posts: [], nextCursor: null }));
		await expect(keySocialFeedService.getPostsPage('k1')).resolves.toEqual({
			posts: [],
			nextCursor: null,
		});
		expect(mockGet).toHaveBeenCalledWith('/keys/k1/feed', { params: {} });

		mockPost.mockRejectedValueOnce(axiosError(400, 'bad post'));
		await expect(
			keySocialFeedService.createPost('k1', { content: '' })
		).rejects.toBeInstanceOf(ApiError);
	});

	it('lists and revokes sessions', async () => {
		mockGet.mockResolvedValueOnce(ok({ sessions: [] }));
		await expect(sessionService.getSessions('user-1')).resolves.toEqual({ sessions: [] });
		expect(mockGet).toHaveBeenCalledWith('/auth/sessions', { params: { userId: 'user-1' } });

		mockDelete.mockResolvedValueOnce({});
		await sessionService.revokeSession('s1');
		expect(mockDelete).toHaveBeenCalledWith('/auth/sessions/s1');

		mockDelete.mockRejectedValueOnce(axiosError(403, 'cannot revoke current'));
		await expect(sessionService.revokeAllOtherSessions()).rejects.toBeInstanceOf(ApiError);
	});

	it('loads milestone rewards and handles empty wallets', async () => {
		mockGet.mockResolvedValueOnce(ok({ keys: [] }));
		await expect(milestoneRewardsService.getMilestoneRewards('GW')).resolves.toEqual([]);
		expect(mockGet).toHaveBeenCalledWith('/wallets/GW/milestone-rewards');

		mockGet.mockRejectedValueOnce(axiosError(500, 'down'));
		await expect(milestoneRewardsService.getMilestoneRewards('GW')).rejects.toBeInstanceOf(
			ApiError
		);
	});
});
