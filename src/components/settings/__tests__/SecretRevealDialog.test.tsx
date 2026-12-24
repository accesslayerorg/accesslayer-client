import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SecretRevealDialog from '@/components/settings/SecretRevealDialog';
import { renderWithProviders } from '@/test';

const mocks = vi.hoisted(() => ({
	copyTextToClipboard: vi.fn(),
}));

vi.mock('@/utils/clipboard.utils', () => ({
	copyTextToClipboard: mocks.copyTextToClipboard,
}));

describe('SecretRevealDialog (#1680)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.copyTextToClipboard.mockResolvedValue(undefined);
	});

	it('shows the one-time secret when open', () => {
		renderWithProviders(
			<SecretRevealDialog
				open
				secret="ak_live_secret_value"
				onClose={vi.fn()}
			/>
		);

		expect(
			screen.getByRole('heading', { name: /copy your api key now/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('api-key-secret')).toHaveTextContent(
			'ak_live_secret_value'
		);
		expect(screen.getByTestId('secret-reveal-done')).toBeDisabled();
	});

	it('does not render when closed', () => {
		renderWithProviders(
			<SecretRevealDialog
				open={false}
				secret="ak_live_secret_value"
				onClose={vi.fn()}
			/>
		);

		expect(
			screen.queryByTestId('secret-reveal-dialog')
		).not.toBeInTheDocument();
	});

	it('copies the secret to the clipboard', async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<SecretRevealDialog
				open
				secret="ak_live_secret_value"
				onClose={vi.fn()}
			/>
		);

		await user.click(screen.getByTestId('copy-api-key-secret'));

		await waitFor(() =>
			expect(mocks.copyTextToClipboard).toHaveBeenCalledWith(
				'ak_live_secret_value'
			)
		);
		expect(screen.getByTestId('copy-api-key-secret')).toHaveTextContent(
			'Copied'
		);
	});

	it('shows a copy error when clipboard access fails', async () => {
		const user = userEvent.setup();
		mocks.copyTextToClipboard.mockRejectedValue(new Error('denied'));

		renderWithProviders(
			<SecretRevealDialog
				open
				secret="ak_live_secret_value"
				onClose={vi.fn()}
			/>
		);

		await user.click(screen.getByTestId('copy-api-key-secret'));

		expect(await screen.findByRole('alert')).toHaveTextContent(
			/couldn't copy automatically/i
		);
	});

	it('enables Done only after the acknowledgement checkbox is ticked', async () => {
		const user = userEvent.setup();
		const onClose = vi.fn();

		renderWithProviders(
			<SecretRevealDialog
				open
				secret="ak_live_secret_value"
				onClose={onClose}
			/>
		);

		await user.click(screen.getByTestId('secret-reveal-done'));
		expect(onClose).not.toHaveBeenCalled();

		await user.click(
			screen.getByLabelText(/I've saved this key/i)
		);
		expect(screen.getByTestId('secret-reveal-done')).toBeEnabled();

		await user.click(screen.getByTestId('secret-reveal-done'));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
