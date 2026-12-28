import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SecurityNotice from '@/components/auth/SecurityNotice';
import { renderWithProviders } from '@/test';

describe('SecurityNotice (#1680)', () => {
	it('renders the custody warning and acknowledgement checkbox', () => {
		renderWithProviders(
			<SecurityNotice acknowledged={false} onAcknowledgedChange={vi.fn()} />
		);

		expect(
			screen.getByRole('heading', { name: /before we create your wallet/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('custody-notice')).toHaveTextContent(
			/custodial/i
		);
		expect(
			screen.getByRole('checkbox', {
				name: /I understand AccessLayer holds this wallet/i,
			})
		).not.toBeChecked();
	});

	it('reports acknowledgement when the checkbox is ticked', async () => {
		const user = userEvent.setup();
		const onAcknowledgedChange = vi.fn();

		renderWithProviders(
			<SecurityNotice
				acknowledged={false}
				onAcknowledgedChange={onAcknowledgedChange}
			/>
		);

		await user.click(
			screen.getByRole('checkbox', {
				name: /I understand AccessLayer holds this wallet/i,
			})
		);

		expect(onAcknowledgedChange).toHaveBeenCalledWith(true);
	});

	it('reflects an already acknowledged state', () => {
		renderWithProviders(
			<SecurityNotice acknowledged onAcknowledgedChange={vi.fn()} />
		);

		expect(
			screen.getByRole('checkbox', {
				name: /I understand AccessLayer holds this wallet/i,
			})
		).toBeChecked();
	});
});
