import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PushOptInCard } from '@/components/notifications/PushOptInCard';
import { renderWithProviders } from '@/test';

const mocks = vi.hoisted(() => ({
	supported: true,
	permission: 'default' as 'unsupported' | 'default' | 'denied' | 'granted',
	subscribed: false,
	loading: false,
	error: null as string | null,
	enable: vi.fn(),
	disable: vi.fn(),
	toggleEvent: vi.fn(),
}));

vi.mock('@/hooks/usePushSubscription', () => ({
	usePushSubscription: () => ({
		supported: mocks.supported,
		permission: mocks.permission,
		subscribed: mocks.subscribed,
		loading: mocks.loading,
		error: mocks.error,
		enable: mocks.enable,
		disable: mocks.disable,
		toggleEvent: mocks.toggleEvent,
	}),
}));

describe('PushOptInCard (#1680)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.supported = true;
		mocks.permission = 'default';
		mocks.subscribed = false;
		mocks.loading = false;
		mocks.error = null;
		mocks.enable.mockResolvedValue(undefined);
		mocks.disable.mockResolvedValue(undefined);
		mocks.toggleEvent.mockResolvedValue(undefined);
	});

	it('renders the disabled opt-in state', () => {
		renderWithProviders(<PushOptInCard />);

		expect(
			screen.getByRole('heading', { name: /push notifications/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('push-status')).toHaveTextContent(
			'Status: Disabled'
		);
		expect(screen.getByTestId('push-enable-toggle')).not.toBeChecked();
		expect(screen.getByTestId('push-event-toggle-orders')).toBeDisabled();
	});

	it('shows the unsupported state when push is unavailable', () => {
		mocks.supported = false;

		renderWithProviders(<PushOptInCard />);

		expect(
			screen.getByText(/does not support web push notifications/i)
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('push-enable-toggle')
		).not.toBeInTheDocument();
	});

	it('shows a blocked permission alert and disables the toggle', () => {
		mocks.permission = 'denied';

		renderWithProviders(<PushOptInCard />);

		expect(screen.getByTestId('push-status')).toHaveTextContent(
			'Status: Blocked'
		);
		expect(screen.getByTestId('push-permission-denied')).toBeInTheDocument();
		expect(screen.getByTestId('push-enable-toggle')).toBeDisabled();
	});

	it('enables push after the user turns the switch on', async () => {
		const user = userEvent.setup();
		renderWithProviders(<PushOptInCard />);

		await user.click(screen.getByTestId('push-enable-toggle'));

		await waitFor(() => expect(mocks.enable).toHaveBeenCalledTimes(1));
		expect(mocks.enable).toHaveBeenCalledWith({
			orders: true,
			gifts: true,
			priceAlerts: true,
		});
	});

	it('disables push when the subscription is already enabled', async () => {
		const user = userEvent.setup();
		mocks.permission = 'granted';
		mocks.subscribed = true;

		renderWithProviders(<PushOptInCard />);

		expect(screen.getByTestId('push-status')).toHaveTextContent(
			'Status: Enabled'
		);
		await user.click(screen.getByTestId('push-enable-toggle'));

		await waitFor(() => expect(mocks.disable).toHaveBeenCalledTimes(1));
	});

	it('toggles an event preference and notifies the parent', async () => {
		const user = userEvent.setup();
		const onPreferencesChange = vi.fn();
		mocks.permission = 'granted';
		mocks.subscribed = true;

		renderWithProviders(
			<PushOptInCard onPreferencesChange={onPreferencesChange} />
		);

		await user.click(screen.getByTestId('push-event-toggle-gifts'));

		expect(onPreferencesChange).toHaveBeenCalledWith({
			orders: true,
			gifts: false,
			priceAlerts: true,
		});
		await waitFor(() => expect(mocks.toggleEvent).toHaveBeenCalledWith('gifts'));
	});

	it('shows an action error when enable fails', async () => {
		const user = userEvent.setup();
		mocks.enable.mockRejectedValue(new Error('permission dismissed'));

		renderWithProviders(<PushOptInCard />);
		await user.click(screen.getByTestId('push-enable-toggle'));

		expect(await screen.findByTestId('push-error')).toHaveTextContent(
			'permission dismissed'
		);
	});

	it('reverts an event toggle when the backend update fails', async () => {
		const user = userEvent.setup();
		const onPreferencesChange = vi.fn();
		mocks.permission = 'granted';
		mocks.subscribed = true;
		mocks.toggleEvent.mockRejectedValue(new Error('sync failed'));

		renderWithProviders(
			<PushOptInCard onPreferencesChange={onPreferencesChange} />
		);

		await user.click(screen.getByTestId('push-event-toggle-orders'));

		expect(await screen.findByTestId('push-error')).toHaveTextContent(
			'sync failed'
		);
		expect(screen.getByTestId('push-event-toggle-orders')).toBeChecked();
		expect(onPreferencesChange).toHaveBeenLastCalledWith({
			orders: true,
			gifts: true,
			priceAlerts: true,
		});
	});

	it('applies initial preferences from the backend', () => {
		mocks.permission = 'granted';
		mocks.subscribed = true;

		renderWithProviders(
			<PushOptInCard
				initialPreferences={{ orders: false, gifts: true, priceAlerts: false }}
			/>
		);

		expect(screen.getByTestId('push-event-toggle-orders')).not.toBeChecked();
		expect(screen.getByTestId('push-event-toggle-gifts')).toBeChecked();
		expect(screen.getByTestId('push-event-toggle-priceAlerts')).not.toBeChecked();
	});
});
