import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CreateApiKeyModal from '@/components/settings/CreateApiKeyModal';
import { renderWithProviders } from '@/test';

const mocks = vi.hoisted(() => ({
	mutateAsync: vi.fn(),
	isPending: false,
}));

vi.mock('@/hooks/useApiKeys', () => ({
	useCreateApiKey: (onSecretCreated: (created: unknown) => void) => ({
		mutateAsync: async (input: unknown) => {
			const created = await mocks.mutateAsync(input);
			onSecretCreated(created);
			return created;
		},
		isPending: mocks.isPending,
	}),
}));

describe('CreateApiKeyModal (#1680)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.isPending = false;
		mocks.mutateAsync.mockResolvedValue({
			apiKey: {
				id: 'key-1',
				name: 'Production integration',
				prefix: 'ak_live_9f2c',
				scopes: ['read:keys'],
				lastUsedAt: null,
				status: 'active',
				createdAt: '2026-12-01T00:00:00.000Z',
			},
			secret: 'ak_live_secret',
		});
	});

	it('renders the create form when open', () => {
		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={vi.fn()}
				onSecretCreated={vi.fn()}
			/>
		);

		expect(
			screen.getByRole('heading', { name: /create api key/i })
		).toBeInTheDocument();
		expect(screen.getByLabelText(/^name$/i)).toBeInTheDocument();
		expect(screen.getByLabelText(/read:keys/i)).toBeInTheDocument();
	});

	it('does not render the dialog when closed', () => {
		renderWithProviders(
			<CreateApiKeyModal
				open={false}
				onOpenChange={vi.fn()}
				onSecretCreated={vi.fn()}
			/>
		);

		expect(
			screen.queryByTestId('create-api-key-dialog')
		).not.toBeInTheDocument();
	});

	it('requires a name before submitting', async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={vi.fn()}
				onSecretCreated={vi.fn()}
			/>
		);

		await user.click(screen.getByRole('button', { name: /create key/i }));

		expect(screen.getByRole('alert')).toHaveTextContent('Give the key a name.');
		expect(mocks.mutateAsync).not.toHaveBeenCalled();
	});

	it('requires at least one scope', async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={vi.fn()}
				onSecretCreated={vi.fn()}
			/>
		);

		await user.type(screen.getByLabelText(/^name$/i), 'CI bot');
		await user.click(screen.getByRole('button', { name: /create key/i }));

		expect(screen.getByRole('alert')).toHaveTextContent(
			'Select at least one scope.'
		);
		expect(mocks.mutateAsync).not.toHaveBeenCalled();
	});

	it('creates a key with the trimmed name and selected scopes', async () => {
		const user = userEvent.setup();
		const onSecretCreated = vi.fn();
		const onOpenChange = vi.fn();

		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={onOpenChange}
				onSecretCreated={onSecretCreated}
			/>
		);

		await user.type(screen.getByLabelText(/^name$/i), '  Production integration  ');
		await user.click(screen.getByLabelText(/read:keys/i));
		await user.click(screen.getByRole('button', { name: /create key/i }));

		await waitFor(() =>
			expect(mocks.mutateAsync).toHaveBeenCalledWith({
				name: 'Production integration',
				scopes: ['read:keys'],
			})
		);
		expect(onSecretCreated).toHaveBeenCalled();
	});

	it('keeps the form open when creation fails', async () => {
		const user = userEvent.setup();
		mocks.mutateAsync.mockRejectedValue(new Error('create failed'));

		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={vi.fn()}
				onSecretCreated={vi.fn()}
			/>
		);

		await user.type(screen.getByLabelText(/^name$/i), 'CI bot');
		await user.click(screen.getByLabelText(/read:trades/i));
		await user.click(screen.getByRole('button', { name: /create key/i }));

		await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalled());
		expect(screen.getByTestId('create-api-key-dialog')).toBeInTheDocument();
		expect(screen.getByLabelText(/^name$/i)).toHaveValue('CI bot');
	});

	it('closes and resets when cancel is clicked', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();

		renderWithProviders(
			<CreateApiKeyModal
				open
				onOpenChange={onOpenChange}
				onSecretCreated={vi.fn()}
			/>
		);

		await user.type(screen.getByLabelText(/^name$/i), 'temp');
		await user.click(screen.getByRole('button', { name: /cancel/i }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
