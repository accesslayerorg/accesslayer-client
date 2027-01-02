/**
 * Tests for TriggerModal (#1684)
 *
 * Coverage:
 *  - Renders nothing when isOpen is false
 *  - Renders when isOpen is true
 *  - Shows current price
 *  - Validation: requires at least one trigger before submitting
 *  - Validation: take-profit must be above current price
 *  - Validation: stop-loss must be below current price
 *  - Calls onCreateTrigger with correct payload on valid submit
 *  - Calls onClose when Cancel is clicked
 *  - Shows estimated proceeds and % distance for enabled trigger
 *  - Link-triggers checkbox only visible when both are enabled
 */
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TriggerModal } from '@/components/holdings/TriggerModal';

const BASE_PROPS = {
	isOpen: true,
	onClose: vi.fn(),
	currentPrice: 10,
	quantity: 5,
	holdingId: 'holding-1',
	onCreateTrigger: vi.fn(),
	protocolFeePercent: 0.01,
	creatorFeePercent: 0.01,
};

function setup(overrides: Partial<typeof BASE_PROPS> = {}) {
	const props = { ...BASE_PROPS, ...overrides, onClose: vi.fn(), onCreateTrigger: vi.fn() };
	const user = userEvent.setup();
	const utils = render(<TriggerModal {...props} />);
	return { ...utils, user, props };
}

describe('TriggerModal (#1684)', () => {
	it('renders nothing when isOpen is false', () => {
		const { container } = setup({ isOpen: false });
		expect(container.firstChild).toBeNull();
	});

	it('renders the modal heading when isOpen is true', () => {
		setup();
		expect(screen.getByRole('heading', { name: /set triggers/i })).toBeInTheDocument();
	});

	it('displays the current price in the info banner', () => {
		setup({ currentPrice: 42.5 });
		expect(screen.getByText('$42.5000')).toBeInTheDocument();
	});

	it('closes when the Cancel button is clicked', async () => {
		const { user, props } = setup();
		await user.click(screen.getByRole('button', { name: /cancel/i }));
		expect(props.onClose).toHaveBeenCalledOnce();
	});

	it('closes when the × icon button is clicked', async () => {
		const { user, props } = setup();
		// The X button does not have a text label — find by proximity to heading.
		const header = screen.getByRole('heading', { name: /set triggers/i }).closest('div')!;
		const closeBtn = within(header).getByRole('button');
		await user.click(closeBtn);
		expect(props.onClose).toHaveBeenCalledOnce();
	});

	it('shows an error when Create Triggers is clicked with no trigger enabled', async () => {
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(screen.getByText('Set at least one trigger')).toBeInTheDocument();
	});

	it('does not call onCreateTrigger when validation fails', async () => {
		const { user, props } = setup();
		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(props.onCreateTrigger).not.toHaveBeenCalled();
	});

	it('shows take-profit price input after checking the Take-Profit checkbox', async () => {
		const { user } = setup({ currentPrice: 10 });
		const checkbox = screen.getByRole('checkbox', { name: /take-profit/i });
		await user.click(checkbox);
		// A number input should appear for the take-profit price.
		const inputs = screen.getAllByRole('spinbutton');
		expect(inputs.length).toBeGreaterThanOrEqual(1);
	});

	it('validates that take-profit price must exceed the current price', async () => {
		const { user } = setup({ currentPrice: 10 });
		const checkbox = screen.getByRole('checkbox', { name: /take-profit/i });
		await user.click(checkbox);

		// Default value is currentPrice * 1.5 = 15, which is valid.
		// Set it to below current price to trigger the error.
		const input = screen.getAllByRole('spinbutton')[0];
		fireEvent.change(input, { target: { value: '5' } });

		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(
			screen.getByText('Take-profit must be above current price')
		).toBeInTheDocument();
	});

	it('validates that stop-loss price must be below the current price', async () => {
		const { user } = setup({ currentPrice: 10 });
		const checkbox = screen.getByRole('checkbox', { name: /stop-loss/i });
		await user.click(checkbox);

		// Default value is currentPrice * 0.8 = 8, which is valid.
		// Set it above current price to trigger the error.
		const input = screen.getAllByRole('spinbutton')[0];
		fireEvent.change(input, { target: { value: '15' } });

		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(
			screen.getByText('Stop-loss must be below current price')
		).toBeInTheDocument();
	});

	it('calls onCreateTrigger with take-profit payload on valid submit', async () => {
		const { user, props } = setup({ currentPrice: 10 });
		await user.click(screen.getByRole('checkbox', { name: /take-profit/i }));
		// Default trigger price is 15 (currentPrice * 1.5) — valid.
		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(props.onCreateTrigger).toHaveBeenCalledWith(
			expect.objectContaining({
				holdingId: 'holding-1',
				type: 'take-profit',
				triggerPrice: 15,
			})
		);
		expect(props.onClose).toHaveBeenCalledOnce();
	});

	it('calls onCreateTrigger with stop-loss payload on valid submit', async () => {
		const { user, props } = setup({ currentPrice: 10 });
		await user.click(screen.getByRole('checkbox', { name: /stop-loss/i }));
		// Default trigger price is 8 (currentPrice * 0.8) — valid.
		await user.click(screen.getByRole('button', { name: /create triggers/i }));
		expect(props.onCreateTrigger).toHaveBeenCalledWith(
			expect.objectContaining({
				holdingId: 'holding-1',
				type: 'stop-loss',
				triggerPrice: 8,
			})
		);
		expect(props.onClose).toHaveBeenCalledOnce();
	});

	it('shows percentage distance from current price when a trigger is enabled', async () => {
		const { user } = setup({ currentPrice: 10 });
		await user.click(screen.getByRole('checkbox', { name: /take-profit/i }));
		// Default TP is 15 → +50% from current.
		expect(screen.getByText(/\+50\.00% from current/i)).toBeInTheDocument();
	});

	it('shows estimated proceeds when a trigger price is set', async () => {
		const { user } = setup({ currentPrice: 10, quantity: 5 });
		await user.click(screen.getByRole('checkbox', { name: /take-profit/i }));
		// Proceeds text should appear in the TP info block.
		expect(screen.getByText(/est\. proceeds:/i)).toBeInTheDocument();
	});

	it('link-triggers checkbox only appears when both triggers are enabled', async () => {
		const { user } = setup();
		// Before enabling both: no link-triggers checkbox.
		expect(
			screen.queryByRole('checkbox', { name: /link triggers/i })
		).not.toBeInTheDocument();

		await user.click(screen.getByRole('checkbox', { name: /take-profit/i }));
		await user.click(screen.getByRole('checkbox', { name: /stop-loss/i }));

		expect(
			screen.getByRole('checkbox', { name: /link triggers/i })
		).toBeInTheDocument();
	});
});
