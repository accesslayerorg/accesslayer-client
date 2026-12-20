import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AutoInvestDashboardPage from '@/pages/AutoInvestDashboardPage';

const mocks = vi.hoisted(() => ({
	deleteMutate: vi.fn(),
	toggleMutate: vi.fn(),
	updateSettingsMutate: vi.fn(),
}));

vi.mock('@/hooks/useAutoInvest', () => {
	const rules = [
		{
			id: 'rule-1',
			name: 'Blue chip keys',
			enabled: true,
			category: 'Art',
			maxPrice: 120,
			maxPerKey: 2,
			createdAt: '2026-12-01T00:00:00.000Z',
			updatedAt: '2026-12-01T00:00:00.000Z',
		},
	];

	return {
		useAutoInvestRules: () => ({ data: rules, isLoading: false }),
		useAutoInvestHistory: () => ({ data: [], isLoading: false }),
		useAutoInvestSettings: () => ({
			data: { balanceThreshold: 50, paused: false },
		}),
		useCreateAutoInvestRule: () => ({ mutate: vi.fn(), isPending: false }),
		useUpdateAutoInvestRule: () => ({ mutate: vi.fn(), isPending: false }),
		useToggleAutoInvestRule: () => ({
			mutate: mocks.toggleMutate,
			isPending: false,
		}),
		useDeleteAutoInvestRule: () => ({
			mutate: mocks.deleteMutate,
			isPending: false,
		}),
		useUpdateAutoInvestSettings: () => ({
			mutate: mocks.updateSettingsMutate,
			isPending: false,
		}),
	};
});

function renderPage() {
	return render(
		<MemoryRouter>
			<AutoInvestDashboardPage />
		</MemoryRouter>
	);
}

describe('AutoInvestDashboardPage delete confirmation', () => {
	beforeEach(() => {
		mocks.deleteMutate.mockReset();
	});

	it('asks for confirmation and keeps the rule when dismissed', async () => {
		const confirmSpy = vi.spyOn(window, 'confirm');
		renderPage();

		fireEvent.click(screen.getByRole('button', { name: 'Delete rule' }));

		expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
		expect(
			screen.getByText(
				/"Blue chip keys" will be permanently deleted and will stop triggering automatic purchases/
			)
		).toBeInTheDocument();
		expect(confirmSpy).not.toHaveBeenCalled();

		fireEvent.click(screen.getByTestId('confirm-dialog-cancel'));

		await waitFor(() => {
			expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument();
		});
		expect(mocks.deleteMutate).not.toHaveBeenCalled();
		confirmSpy.mockRestore();
	});

	it('deletes the rule after confirmation', async () => {
		renderPage();

		fireEvent.click(screen.getByRole('button', { name: 'Delete rule' }));
		fireEvent.click(screen.getByTestId('confirm-dialog-confirm'));

		await waitFor(() => {
			expect(mocks.deleteMutate).toHaveBeenCalledWith('rule-1');
		});
	});
});
