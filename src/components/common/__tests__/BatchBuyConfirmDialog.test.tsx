import type { ComponentProps } from 'react';
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BatchBuyConfirmDialog from '../BatchBuyConfirmDialog';
import { useBatchBuyStore } from '@/hooks/useBatchBuyStore';

function renderDialog(
	overrides: Partial<ComponentProps<typeof BatchBuyConfirmDialog>> = {}
) {
	const props = {
		open: true,
		onOpenChange: vi.fn(),
		onConfirm: vi.fn(),
		...overrides,
	};
	render(<BatchBuyConfirmDialog {...props} />);
	return { user: userEvent.setup(), ...props };
}

const valueOf = (label: string) =>
	screen.getByText(label).nextElementSibling?.textContent;
const slider = () =>
	screen.getByRole('slider', { name: /slippage tolerance/i });

describe('BatchBuyConfirmDialog (#1623)', () => {
	beforeEach(() => {
		useBatchBuyStore.setState({
			slippageBps: 100,
			items: [
				{
					creatorId: 'ada',
					creatorName: 'Ada',
					priceStroops: 10_000_000,
					quantity: 2,
				},
				{
					creatorId: 'grace',
					creatorName: 'Grace',
					priceStroops: 30_000_000,
					quantity: 1,
				},
			],
		});
	});
	afterEach(() => {
		cleanup();
		useBatchBuyStore.setState({ items: [], slippageBps: 100 });
	});

	it('lists each order with its subtotal and slippage-inclusive maximum', () => {
		renderDialog();
		const table = screen.getByRole('table', { name: 'Batch order summary' });
		const cells = within(table)
			.getAllByRole('row')
			.slice(1)
			.map(row =>
				within(row)
					.getAllByRole('cell')
					.slice(1)
					.map(cell => cell.textContent)
			);
		expect(within(table).getByText('Ada')).toBeInTheDocument();
		expect(cells).toEqual([
			['2', '2 XLM', '2.02 XLM'],
			['1', '3 XLM', '3.03 XLM'],
		]);
		expect(valueOf('Estimated total')).toBe('5 XLM');
		expect(valueOf('Max total (incl. slippage)')).toBe('5.05 XLM');
	});

	it('recalculates only the maximum when slippage changes', () => {
		renderDialog();
		// user-event has no gesture for range inputs.
		fireEvent.change(slider(), { target: { value: '5' } });
		expect(slider()).toHaveAccessibleName('Slippage tolerance: 5.0 percent');
		expect(valueOf('Estimated total')).toBe('5 XLM');
		expect(valueOf('Max total (incl. slippage)')).toBe('5.25 XLM');
	});

	it('confirms and cancels', async () => {
		const { user, onConfirm, onOpenChange } = renderDialog();
		await user.click(
			screen.getByRole('button', { name: /confirm purchase/i })
		);
		expect(onConfirm).toHaveBeenCalledOnce();
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	});

	it('cannot be changed or dismissed while submitting', async () => {
		const { user, onConfirm, onOpenChange } = renderDialog({
			isSubmitting: true,
		});
		expect(slider()).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
		expect(screen.getByTestId('batch-confirm-submit')).toBeDisabled();
		await user.keyboard('{Escape}');
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(onConfirm).not.toHaveBeenCalled();
	});
});
