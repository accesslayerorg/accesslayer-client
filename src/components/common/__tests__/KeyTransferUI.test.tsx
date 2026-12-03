import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import KeyTransferUI from '../KeyTransferUI';
import type { RoyaltyEnforcement } from '@/hooks/useRoyaltyEnforcement';
import * as stellarService from '@/services/stellar';

const VALID_ADDR = 'GB5XVAABEQMY63WTHDQ5RXADGYF345VWMNPTN2GFUDZT57D57ZQTJ7PS';

const mockRoyaltyEnforcement = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useRoyaltyEnforcement', () => ({
	useRoyaltyEnforcement: mockRoyaltyEnforcement,
}));

function enforcement(
	overrides: Partial<RoyaltyEnforcement> = {}
): RoyaltyEnforcement {
	return {
		enforced: true,
		locked: false,
		approvedMarketplaces: [],
		...overrides,
	};
}

function openTransferForm() {
	fireEvent.click(
		screen.getByRole('button', {
			name: /initiate transfer/i,
		})
	);
}

describe('KeyTransferUI', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		stellarService.clearFederationCache();
		vi.restoreAllMocks();
		mockRoyaltyEnforcement.mockReturnValue({ data: undefined });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('disables submit until federation address resolves to a valid account', async () => {
		vi.spyOn(stellarService.FederationServer, 'resolve').mockResolvedValue({
			account_id: VALID_ADDR,
		});

		render(
			<KeyTransferUI keyId="key-1" keyName="Master Key" currentOwner="You" />
		);

		// Open transfer form
		const initiateBtn = screen.getByRole('button', {
			name: /initiate transfer/i,
		});
		fireEvent.click(initiateBtn);

		const addressInput = screen.getByLabelText(/recipient address/i);
		const submitBtn = screen.getByRole('button', {
			name: /send transfer request/i,
		});

		// Initially submit disabled
		expect(submitBtn).toBeDisabled();

		// Enter federation address
		fireEvent.change(addressInput, {
			target: { value: 'alice*example.com' },
		});

		// Submit is still disabled while resolving
		expect(submitBtn).toBeDisabled();

		// Advance timer past debounce to resolve
		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		expect(screen.getByTestId('address-resolved')).toBeInTheDocument();
		expect(submitBtn).not.toBeDisabled();
	});

	it('enables submit for raw valid public key without resolution', async () => {
		render(
			<KeyTransferUI keyId="key-1" keyName="Master Key" currentOwner="You" />
		);

		const initiateBtn = screen.getByRole('button', {
			name: /initiate transfer/i,
		});
		fireEvent.click(initiateBtn);

		const addressInput = screen.getByLabelText(/recipient address/i);
		const submitBtn = screen.getByRole('button', {
			name: /send transfer request/i,
		});

		fireEvent.change(addressInput, { target: { value: VALID_ADDR } });

		expect(submitBtn).not.toBeDisabled();
	});

	it('blocks a direct wallet transfer when royalty enforcement is enabled', () => {
		mockRoyaltyEnforcement.mockReturnValue({ data: enforcement() });

		render(
			<KeyTransferUI keyId="key-1" keyName="Master Key" currentOwner="You" />
		);
		openTransferForm();

		fireEvent.change(screen.getByLabelText(/recipient address/i), {
			target: { value: VALID_ADDR },
		});

		expect(
			screen.getAllByText(/royalty enforcement is active/i).length
		).toBeGreaterThan(0);
		expect(
			screen.getByText(/this recipient is not an approved marketplace/i)
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: /send transfer request/i })
		).toBeDisabled();
	});

	it('allows an approved marketplace recipient under royalty enforcement', () => {
		mockRoyaltyEnforcement.mockReturnValue({
			data: enforcement({
				approvedMarketplaces: [
					{
						id: 'marketplace-1',
						name: 'Marketplace',
						url: 'https://marketplace.example',
						approvedAt: '2026-01-01T00:00:00.000Z',
						address: VALID_ADDR,
					},
				],
			}),
		});

		render(
			<KeyTransferUI keyId="key-1" keyName="Master Key" currentOwner="You" />
		);
		openTransferForm();

		fireEvent.change(screen.getByLabelText(/recipient address/i), {
			target: { value: VALID_ADDR },
		});

		expect(
			screen.queryByText(/this recipient is not an approved marketplace/i)
		).not.toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: /send transfer request/i })
		).not.toBeDisabled();
	});

	it('shows locked enforcement copy when the threshold has been reached', () => {
		mockRoyaltyEnforcement.mockReturnValue({
			data: enforcement({ locked: true }),
		});

		render(
			<KeyTransferUI keyId="key-1" keyName="Master Key" currentOwner="You" />
		);

		expect(
			screen.getByText(/enforcement setting is locked/i)
		).toBeInTheDocument();
	});
});
