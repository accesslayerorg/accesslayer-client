import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KeyRolesPanel from '@/components/creator/KeyRolesPanel';
import {
	keyRolesService,
	type KeyRoleHolder,
} from '@/services/keyRoles.service';

const CREATOR_WALLET = `G${'A'.repeat(55)}`;
const MOD_WALLET = `G${'B'.repeat(55)}`;
const DIST_WALLET = `G${'C'.repeat(55)}`;
const ANALYST_WALLET = `G${'D'.repeat(55)}`;
const NEW_WALLET = `G${'E'.repeat(55)}`;

const INITIAL_ROLES: KeyRoleHolder[] = [
	{
		id: '1',
		wallet: CREATOR_WALLET,
		role: 'MODERATOR',
		grantedAt: '2026-12-01T12:00:00.000Z',
	},
	{
		id: '2',
		wallet: MOD_WALLET,
		role: 'MODERATOR',
		grantedAt: '2026-12-02T12:00:00.000Z',
	},
	{
		id: '3',
		wallet: DIST_WALLET,
		role: 'DISTRIBUTOR',
		grantedAt: '2026-12-03T12:00:00.000Z',
	},
	{
		id: '4',
		wallet: ANALYST_WALLET,
		role: 'ANALYST',
		grantedAt: '2026-12-04T12:00:00.000Z',
	},
];

describe('KeyRolesPanel', () => {
	let currentRoles: KeyRoleHolder[];

	beforeEach(() => {
		vi.restoreAllMocks();
		currentRoles = [...INITIAL_ROLES];

		vi.spyOn(keyRolesService, 'getKeyRoles').mockImplementation(async () => [
			...currentRoles,
		]);
		vi.spyOn(keyRolesService, 'grantKeyRole').mockImplementation(
			async (_keyId, input) => {
				const created: KeyRoleHolder = {
					id: `role-${Date.now()}`,
					wallet: input.wallet,
					role: input.role,
					grantedAt: '2026-12-20T12:00:00.000Z',
				};
				currentRoles = [created, ...currentRoles];
				return created;
			}
		);
		vi.spyOn(keyRolesService, 'revokeKeyRole').mockImplementation(
			async (_keyId, input) => {
				currentRoles = currentRoles.filter(
					r => !(r.wallet === input.wallet && r.role === input.role)
				);
			}
		);
	});

	it('renders Moderator, Distributor, and Analyst tabs with accurate role holders', async () => {
		const user = userEvent.setup();
		render(
			<KeyRolesPanel
				keyId="key-1"
				creatorWallet={CREATOR_WALLET}
				keyTitle="Alpha Key"
			/>
		);

		await waitFor(() => {
			expect(
				screen.getByTestId(`role-holder-${MOD_WALLET}`)
			).toBeInTheDocument();
		});
		expect(
			screen.getByTestId(`role-holder-${CREATOR_WALLET}`)
		).toBeInTheDocument();
		expect(
			screen.queryByTestId(`role-holder-${DIST_WALLET}`)
		).not.toBeInTheDocument();

		await user.click(screen.getByTestId('role-tab-DISTRIBUTOR'));
		expect(
			screen.getByTestId(`role-holder-${DIST_WALLET}`)
		).toBeInTheDocument();

		await user.click(screen.getByTestId('role-tab-ANALYST'));
		expect(
			screen.getByTestId(`role-holder-${ANALYST_WALLET}`)
		).toBeInTheDocument();
	});

	it('prevents revoking the creator own wallet', async () => {
		render(
			<KeyRolesPanel
				keyId="key-1"
				creatorWallet={CREATOR_WALLET}
				keyTitle="Alpha Key"
			/>
		);

		await waitFor(() => {
			expect(
				screen.getByTestId(`revoke-role-${CREATOR_WALLET}`)
			).toBeDisabled();
		});
		expect(screen.getByTestId('creator-role-badge')).toHaveTextContent(
			'Creator'
		);
		expect(
			screen.getByTestId(`revoke-role-${MOD_WALLET}`)
		).not.toBeDisabled();
	});

	it('rejects invalid wallet addresses with an inline validation error', async () => {
		render(
			<KeyRolesPanel
				keyId="key-1"
				creatorWallet={CREATOR_WALLET}
				keyTitle="Alpha Key"
			/>
		);

		await waitFor(() => {
			expect(
				screen.getByTestId('open-grant-role-modal')
			).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('open-grant-role-modal'));
		fireEvent.change(screen.getByTestId('grant-role-wallet-input'), {
			target: { value: 'invalid-wallet' },
		});
		fireEvent.click(screen.getByTestId('confirm-grant-role-button'));

		expect(screen.getByTestId('grant-role-wallet-error')).toHaveTextContent(
			'Enter a valid Stellar wallet address'
		);
		expect(keyRolesService.grantKeyRole).not.toHaveBeenCalled();
	});

	it('grants a role via modal and immediately updates the role list', async () => {
		render(
			<KeyRolesPanel
				keyId="key-1"
				creatorWallet={CREATOR_WALLET}
				keyTitle="Alpha Key"
			/>
		);

		await waitFor(() => {
			expect(
				screen.getByTestId('open-grant-role-modal')
			).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('open-grant-role-modal'));
		fireEvent.change(screen.getByTestId('grant-role-wallet-input'), {
			target: { value: NEW_WALLET },
		});
		fireEvent.change(screen.getByTestId('grant-role-select'), {
			target: { value: 'DISTRIBUTOR' },
		});
		fireEvent.click(screen.getByTestId('confirm-grant-role-button'));

		await waitFor(() => {
			expect(keyRolesService.grantKeyRole).toHaveBeenCalledWith('key-1', {
				wallet: NEW_WALLET,
				role: 'DISTRIBUTOR',
			});
			expect(
				screen.getByTestId(`role-holder-${NEW_WALLET}`)
			).toBeInTheDocument();
		});
	});

	it('revokes a role after confirmation and removes the wallet from the list', async () => {
		render(
			<KeyRolesPanel
				keyId="key-1"
				creatorWallet={CREATOR_WALLET}
				keyTitle="Alpha Key"
			/>
		);

		await waitFor(() => {
			expect(
				screen.getByTestId(`role-holder-${MOD_WALLET}`)
			).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId(`revoke-role-${MOD_WALLET}`));
		expect(screen.getByTestId('revoke-role-dialog')).toBeInTheDocument();

		fireEvent.click(screen.getByTestId('confirm-revoke-role-button'));

		await waitFor(() => {
			expect(keyRolesService.revokeKeyRole).toHaveBeenCalledWith('key-1', {
				wallet: MOD_WALLET,
				role: 'MODERATOR',
			});
			expect(
				screen.queryByTestId(`role-holder-${MOD_WALLET}`)
			).not.toBeInTheDocument();
		});
	});
});
