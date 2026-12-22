import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	fetchKeyRoles,
	keyRolesService,
	normalizeKeyRolesResponse,
} from '@/services/keyRoles.service';

describe('keyRoles.service', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches and normalizes role holders from GET /keys/:id/roles', async () => {
		const getSpy = vi
			.spyOn(
				(
					keyRolesService as unknown as {
						api: { get: (...args: unknown[]) => Promise<unknown> };
					}
				).api,
				'get'
			)
			.mockResolvedValueOnce({
				data: {
					success: true,
					data: [
						{
							id: 'r-1',
							wallet: `G${'A'.repeat(55)}`,
							role: 'MODERATOR',
							grantedAt: '2026-12-01T00:00:00.000Z',
						},
					],
				},
			});

		const roles = await fetchKeyRoles('key-123');
		expect(getSpy).toHaveBeenCalledWith('/keys/key-123/roles');
		expect(roles).toEqual([
			{
				id: 'r-1',
				wallet: `G${'A'.repeat(55)}`,
				role: 'MODERATOR',
				grantedAt: '2026-12-01T00:00:00.000Z',
			},
		]);
	});

	it('grants a role via POST /keys/:id/roles', async () => {
		const wallet = `G${'B'.repeat(55)}`;
		const postSpy = vi
			.spyOn(
				(
					keyRolesService as unknown as {
						api: { post: (...args: unknown[]) => Promise<unknown> };
					}
				).api,
				'post'
			)
			.mockResolvedValueOnce({
				data: {
					success: true,
					data: {
						id: 'r-2',
						wallet,
						role: 'DISTRIBUTOR',
						grantedAt: '2026-12-10T00:00:00.000Z',
					},
				},
			});

		const created = await keyRolesService.grantKeyRole('key-123', {
			wallet,
			role: 'DISTRIBUTOR',
		});

		expect(postSpy).toHaveBeenCalledWith('/keys/key-123/roles', {
			wallet,
			role: 'DISTRIBUTOR',
		});
		expect(created.role).toBe('DISTRIBUTOR');
		expect(created.wallet).toBe(wallet);
	});

	it('revokes a role via DELETE /keys/:id/roles', async () => {
		const wallet = `G${'C'.repeat(55)}`;
		const deleteSpy = vi
			.spyOn(
				(
					keyRolesService as unknown as {
						api: { delete: (...args: unknown[]) => Promise<unknown> };
					}
				).api,
				'delete'
			)
			.mockResolvedValueOnce({ data: { success: true } });

		await keyRolesService.revokeKeyRole('key-123', {
			wallet,
			role: 'ANALYST',
		});

		expect(deleteSpy).toHaveBeenCalledWith('/keys/key-123/roles', {
			data: { wallet, role: 'ANALYST' },
		});
	});

	it('normalizes envelope variants', () => {
		const wallet = `G${'D'.repeat(55)}`;
		const list = normalizeKeyRolesResponse({
			roles: [
				{
					walletAddress: wallet,
					role: 'analyst',
					createdAt: '2026-12-15T00:00:00.000Z',
				},
			],
		});
		expect(list).toHaveLength(1);
		expect(list[0]).toMatchObject({
			wallet,
			role: 'ANALYST',
			grantedAt: '2026-12-15T00:00:00.000Z',
		});
	});
});
