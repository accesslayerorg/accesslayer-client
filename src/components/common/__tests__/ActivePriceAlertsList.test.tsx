import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ActivePriceAlertsList from '../ActivePriceAlertsList';
import {
	useActivePriceAlerts,
	useDeletePriceAlert,
	useUpdatePriceAlert,
} from '@/hooks/usePriceAlerts';

vi.mock('@/hooks/usePriceAlerts', () => ({
	useActivePriceAlerts: vi.fn(),
	useDeletePriceAlert: vi.fn(),
	useUpdatePriceAlert: vi.fn(),
}));

const alerts = [
	{
		id: 'alert-1',
		keyId: 'key-1',
		keyTitle: 'Ada Keys',
		targetPrice: 12,
		direction: 'above' as const,
	},
	{
		id: 'alert-2',
		keyId: 'key-2',
		keyName: 'Grace Keys',
		targetPrice: 4,
		direction: 'below' as const,
	},
];

const updateAsync = vi.fn();
const deleteAsync = vi.fn();

function mockAlerts(
	overrides: Partial<Record<'data' | 'isLoading' | 'isError', unknown>> = {}
) {
	vi.mocked(useActivePriceAlerts).mockReturnValue({
		data: alerts,
		isLoading: false,
		isError: false,
		...overrides,
	} as unknown as ReturnType<typeof useActivePriceAlerts>);
}

const row = (id: string) => within(screen.getByTestId(`price-alert-row-${id}`));

describe('ActivePriceAlertsList (#1622)', () => {
	beforeEach(() => {
		updateAsync.mockReset().mockResolvedValue(undefined);
		deleteAsync.mockReset().mockResolvedValue(undefined);
		vi.mocked(useUpdatePriceAlert).mockReturnValue({
			mutateAsync: updateAsync,
			isPending: false,
		} as unknown as ReturnType<typeof useUpdatePriceAlert>);
		vi.mocked(useDeletePriceAlert).mockReturnValue({
			mutateAsync: deleteAsync,
			isPending: false,
		} as unknown as ReturnType<typeof useDeletePriceAlert>);
		mockAlerts();
	});
	afterEach(cleanup);

	it('shows a loading state', () => {
		mockAlerts({ data: undefined, isLoading: true });
		render(<ActivePriceAlertsList userId="GUSER" />);
		expect(screen.getByText('Loading alerts…')).toBeInTheDocument();
	});

	it('shows an error state', () => {
		mockAlerts({ data: undefined, isError: true });
		render(<ActivePriceAlertsList userId="GUSER" />);
		expect(
			screen.getByText(/could not load your price alerts/i)
		).toBeInTheDocument();
	});

	it('shows an empty state', () => {
		mockAlerts({ data: [] });
		render(<ActivePriceAlertsList userId="GUSER" />);
		expect(screen.getByText(/no active price alerts/i)).toBeInTheDocument();
	});

	it('lists every alert with its direction and target', () => {
		render(<ActivePriceAlertsList userId="GUSER" />);
		expect(screen.getByTestId('price-alert-row-alert-1')).toHaveTextContent(
			/Ada Keys.*above 12 XLM/
		);
		expect(screen.getByTestId('price-alert-row-alert-2')).toHaveTextContent(
			/Grace Keys.*below 4 XLM/
		);
	});

	it('deletes only the chosen alert', async () => {
		const user = userEvent.setup();
		render(<ActivePriceAlertsList userId="GUSER" />);
		await user.click(row('alert-2').getByRole('button', { name: 'Delete' }));
		expect(deleteAsync).toHaveBeenCalledExactlyOnceWith('alert-2');
	});

	it('edits an alert against the resolved current price, then closes', async () => {
		const user = userEvent.setup();
		render(
			<ActivePriceAlertsList userId="GUSER" resolveCurrentPrice={() => 10} />
		);

		await user.click(row('alert-1').getByRole('button', { name: 'Edit' }));
		const dialog = screen.getByRole('dialog', { name: 'Edit price alert' });
		expect(dialog).toHaveTextContent('Current price: 10 XLM');

		const target = screen.getByLabelText(/target price/i);
		await user.clear(target);
		await user.type(target, '15');
		await user.click(screen.getByRole('button', { name: 'Save changes' }));

		expect(updateAsync).toHaveBeenCalledExactlyOnceWith({
			alertId: 'alert-1',
			targetPrice: 15,
			direction: 'above',
		});
		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});

	it('keeps the editor open with the reason when an update fails', async () => {
		updateAsync.mockRejectedValue(new Error('Alert service unavailable'));
		const user = userEvent.setup();
		render(
			<ActivePriceAlertsList userId="GUSER" resolveCurrentPrice={() => 10} />
		);

		await user.click(row('alert-1').getByRole('button', { name: 'Edit' }));
		await user.click(screen.getByRole('button', { name: 'Save changes' }));

		expect(await screen.findByRole('status')).toHaveTextContent(
			'Alert service unavailable'
		);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});
});
