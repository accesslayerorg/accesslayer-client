import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AtomicSwapProposalReview } from '../AtomicSwapProposalReview';
import {
	acceptAtomicSwapProposal,
	cancelAtomicSwapProposal,
	fetchAtomicSwapProposal,
} from '@/services/atomicSwap.service';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import { getSimulatedActionState } from '@/utils/demoMode.utils';
import showToast from '@/utils/toast.util';
import {
	createDeferred,
	renderWithProviders,
	TEST_CREATOR_ADDRESS,
	TEST_WALLET_ADDRESS,
} from '@/test';
import type { AtomicSwapProposal } from '@/types/atomicSwap';

vi.mock('@/services/atomicSwap.service', async importOriginal => ({
	...(await importOriginal<typeof import('@/services/atomicSwap.service')>()),
	fetchAtomicSwapProposal: vi.fn(),
	acceptAtomicSwapProposal: vi.fn(),
	cancelAtomicSwapProposal: vi.fn(),
}));
vi.mock('@/utils/demoMode.utils', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/utils/demoMode.utils')>();
	return {
		...actual,
		getSimulatedActionState: vi.fn(actual.getSimulatedActionState),
	};
});
vi.mock('@/utils/clipboard.utils', () => ({ copyTextToClipboard: vi.fn() }));
vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn(), transactionSuccess: vi.fn() },
}));

const PROPOSER = TEST_CREATOR_ADDRESS;
const COUNTERPARTY = TEST_WALLET_ADDRESS;

const buildProposal = (
	overrides: Partial<AtomicSwapProposal> = {}
): AtomicSwapProposal => ({
	id: 'swap_1',
	proposer: 'Ada',
	proposerAddress: PROPOSER,
	counterpartyAddress: COUNTERPARTY,
	offeredKeyId: 'ada',
	offeredKeyName: 'Ada Keys',
	offeredAmount: 2,
	desiredKeyId: 'grace',
	desiredKeyName: 'Grace Keys',
	desiredAmount: 1500,
	status: 'pending',
	createdAt: Date.now() - 60_000,
	expiresAt: Date.now() + 3_600_000,
	...overrides,
});

const mockFetch = vi.mocked(fetchAtomicSwapProposal);
const mockAccept = vi.mocked(acceptAtomicSwapProposal);
const mockCancel = vi.mocked(cancelAtomicSwapProposal);

function renderReview(address?: string) {
	renderWithProviders(
		<Routes>
			<Route
				path="/swap/:proposalId"
				element={<AtomicSwapProposalReview />}
			/>
			<Route path="/" element={<p>Marketplace home</p>} />
		</Routes>,
		{ route: '/swap/swap_1', wallet: address ? { address } : null }
	);
	return userEvent.setup();
}

const findTitle = () =>
	screen.findByRole('heading', { name: 'Atomic Swap Proposal' });

describe('AtomicSwapProposalReview (#1623)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockFetch.mockResolvedValue(buildProposal());
		vi.mocked(copyTextToClipboard).mockResolvedValue(undefined);
	});
	afterEach(cleanup);

	it('shows a loading state until the proposal arrives', async () => {
		const deferred = createDeferred<AtomicSwapProposal | null>();
		mockFetch.mockReturnValue(deferred.promise);
		renderReview(COUNTERPARTY);
		expect(screen.getByText('Loading proposal…')).toBeInTheDocument();
		deferred.resolve(buildProposal());
		expect(await findTitle()).toBeInTheDocument();
		expect(mockFetch).toHaveBeenCalledWith({ proposalId: 'swap_1' });
	});

	it.each([
		['is missing', () => mockFetch.mockResolvedValue(null)],
		['fails to load', () => mockFetch.mockRejectedValue(new Error('500'))],
	])('offers a way back when the proposal %s', async (_case, arrange) => {
		arrange();
		const user = renderReview(COUNTERPARTY);
		expect(
			await screen.findByRole('heading', { name: 'Proposal not found' })
		).toBeInTheDocument();
		await user.click(
			screen.getByRole('button', { name: 'Back to marketplace' })
		);
		expect(screen.getByText('Marketplace home')).toBeInTheDocument();
	});

	it('shows both sides with formatted amounts', async () => {
		renderReview(COUNTERPARTY);
		await findTitle();
		expect(screen.getByText('Ada Keys')).toBeInTheDocument();
		expect(screen.getByText('2 keys')).toBeInTheDocument();
		expect(screen.getByText('Grace Keys')).toBeInTheDocument();
		expect(screen.getByText('1,500 keys')).toBeInTheDocument();
		expect(screen.getByText('Pending')).toBeInTheDocument();
	});

	it('lets the counterparty accept and then shows the executed swap', async () => {
		mockAccept.mockResolvedValue({
			transactionHash: 'abcdef1234567890',
			proposal: buildProposal({
				status: 'executed',
				executedAt: Date.now(),
				transactionHash: 'abcdef1234567890',
			}),
		});
		const user = renderReview(COUNTERPARTY);
		await user.click(
			await screen.findByRole('button', { name: /accept & execute swap/i })
		);

		expect(await screen.findByText('Swap executed')).toBeInTheDocument();
		expect(mockAccept).toHaveBeenCalledExactlyOnceWith({
			proposalId: 'swap_1',
			counterpartyAddress: COUNTERPARTY,
		});
		expect(
			screen.queryByRole('button', { name: /accept & execute/i })
		).not.toBeInTheDocument();
	});

	it('stays pending and reports the reason when accepting fails', async () => {
		mockAccept.mockRejectedValue(new Error('Insufficient keys'));
		const user = renderReview(COUNTERPARTY);
		await user.click(
			await screen.findByRole('button', { name: /accept & execute swap/i })
		);
		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Insufficient keys')
		);
		expect(screen.getByText('Pending')).toBeInTheDocument();
		expect(showToast.transactionSuccess).not.toHaveBeenCalled();
	});

	it('treats an accept without a transaction hash as a failure', async () => {
		mockAccept.mockResolvedValue({
			transactionHash: '',
			proposal: buildProposal({ status: 'executed' }),
		});
		const user = renderReview(COUNTERPARTY);
		await user.click(
			await screen.findByRole('button', { name: /accept & execute swap/i })
		);
		await waitFor(() => expect(showToast.error).toHaveBeenCalled());
		expect(showToast.transactionSuccess).not.toHaveBeenCalled();
		expect(screen.queryByText('Swap executed')).not.toBeInTheDocument();
	});

	it('blocks accepting while swaps are simulated outside demo mode', async () => {
		vi.mocked(getSimulatedActionState).mockReturnValue({
			features: [],
			isSimulated: true,
			isBlocked: true,
			blockedReason: 'Swaps are not connected yet.',
		});
		renderReview(COUNTERPARTY);
		const accept = await screen.findByRole('button', {
			name: /accept & execute swap/i,
		});
		expect(accept).toBeDisabled();
		expect(accept).toHaveAttribute('title', 'Swaps are not connected yet.');
		vi.mocked(getSimulatedActionState).mockReset();
		const actual = await vi.importActual<
			typeof import('@/utils/demoMode.utils')
		>('@/utils/demoMode.utils');
		vi.mocked(getSimulatedActionState).mockImplementation(
			actual.getSimulatedActionState
		);
	});

	it('lets the proposer cancel but not accept', async () => {
		mockCancel.mockResolvedValue({
			transactionHash: 'cafe',
			proposal: buildProposal({ status: 'cancelled' }),
		});
		const user = renderReview(PROPOSER);
		const cancel = await screen.findByRole('button', {
			name: /cancel proposal/i,
		});
		expect(
			screen.queryByRole('button', { name: /accept & execute/i })
		).not.toBeInTheDocument();

		await user.click(cancel);

		expect(await screen.findByText('Cancelled')).toBeInTheDocument();
		expect(mockCancel).toHaveBeenCalledExactlyOnceWith({
			proposalId: 'swap_1',
			proposerAddress: PROPOSER,
		});
	});

	it('keeps the proposal when cancelling fails', async () => {
		mockCancel.mockRejectedValue(new Error('Cancel refused'));
		const user = renderReview(PROPOSER);
		await user.click(
			await screen.findByRole('button', { name: /cancel proposal/i })
		);
		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Cancel refused')
		);
		expect(screen.getByText('Pending')).toBeInTheDocument();
	});

	it('asks a disconnected visitor to connect', async () => {
		renderReview();
		expect(
			await screen.findByText('Connect your wallet to accept this proposal.')
		).toBeInTheDocument();
	});

	it('does not offer acceptance on an expired proposal', async () => {
		mockFetch.mockResolvedValue(
			buildProposal({ expiresAt: Date.now() - 60_000 })
		);
		renderReview(COUNTERPARTY);
		expect(
			await screen.findByText('This proposal has expired')
		).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: /accept & execute/i })
		).not.toBeInTheDocument();
	});

	it('shows an accepted proposal as awaiting confirmation', async () => {
		mockFetch.mockResolvedValue(buildProposal({ status: 'accepted' }));
		renderReview(COUNTERPARTY);
		expect(
			await screen.findByText('Waiting for on-chain confirmation…')
		).toBeInTheDocument();
	});

	it('copies the link and reports a failed copy', async () => {
		const user = renderReview(COUNTERPARTY);
		await user.click(
			await screen.findByRole('button', { name: 'Copy link' })
		);
		expect(
			await screen.findByRole('button', { name: 'Copied!' })
		).toBeInTheDocument();
		expect(copyTextToClipboard).toHaveBeenCalledWith(window.location.href);

		vi.mocked(copyTextToClipboard).mockRejectedValue(new Error('denied'));
		await user.click(screen.getByRole('button', { name: 'Copied!' }));
		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Copy failed')
		);
	});
});
