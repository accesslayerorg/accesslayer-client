import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProposalCreatePage from '@/pages/ProposalCreatePage';
import { governanceContractService } from '@/services/governanceContract.service';

const mockMutateAsync = vi.fn();
vi.mock('@/hooks/useGovernanceProposals', () => ({
	useCreateProposalMutation: () => ({ mutateAsync: mockMutateAsync }),
}));
vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
		isConnected: true,
		loading: false,
		activeSigner: { type: 'extension', getPublicKey: vi.fn(), sign: vi.fn() },
	}),
}));
vi.mock('@/hooks/useProfileStore', () => ({
	useProfileStore: (selector: (s: { profile: { emailVerified: boolean } }) => unknown) =>
		selector({ profile: { emailVerified: true } }),
}));
vi.mock('@/services/governanceContract.service', () => ({
	governanceContractService: { createProposal: vi.fn() },
}));
vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn() },
}));

describe('ProposalCreatePage (#1553)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(governanceContractService.createProposal).mockResolvedValue({ proposalId: 'chain-42', hash: '0xabc' });
	});
	afterEach(() => cleanup());

	const fillForm = async (user: ReturnType<typeof userEvent.setup>, value = '60') => {
		await user.type(screen.getByLabelText(/title/i), 'Raise quorum');
		await user.type(screen.getByLabelText(/description/i), 'Improve governance participation.');
		await user.selectOptions(screen.getByLabelText(/parameter to change/i), 'quorum_threshold');
		await user.type(screen.getByLabelText(/proposed value/i), value);
	};

	it('submits through contract service and displays the returned proposal ID', async () => {
		mockMutateAsync.mockResolvedValue({ id: 'gov-real-123' });
		const user = userEvent.setup();
		render(<MemoryRouter><ProposalCreatePage /></MemoryRouter>);
		await fillForm(user);
		await user.click(screen.getByRole('button', { name: /submit proposal/i }));
		await waitFor(() => expect(screen.getByText('gov-real-123')).toBeInTheDocument());
		expect(governanceContractService.createProposal).toHaveBeenCalledOnce();
		expect(mockMutateAsync).toHaveBeenCalledOnce();
	});

	it('shows field-level validation errors and preserves form data on failure with retry', async () => {
		const user = userEvent.setup();
		render(<MemoryRouter><ProposalCreatePage /></MemoryRouter>);
		await fillForm(user, '-5');
		await user.click(screen.getByRole('button', { name: /submit proposal/i }));
		expect(screen.getByText(/proposed value must be a non-negative number/i)).toBeInTheDocument();
		expect(mockMutateAsync).not.toHaveBeenCalled();

		await user.clear(screen.getByLabelText(/proposed value/i));
		await user.type(screen.getByLabelText(/proposed value/i), '60');
		mockMutateAsync.mockRejectedValueOnce(new Error('Network down')).mockResolvedValueOnce({ id: 'gov-retry-9' });
		await user.click(screen.getByRole('button', { name: /submit proposal/i }));
		await waitFor(() => expect(screen.getByText('Network down')).toBeInTheDocument());
		expect(screen.getByLabelText(/title/i)).toHaveValue('Raise quorum');
		await user.click(screen.getByRole('button', { name: /retry/i }));
		await waitFor(() => expect(screen.getByText('gov-retry-9')).toBeInTheDocument());
	});
});
