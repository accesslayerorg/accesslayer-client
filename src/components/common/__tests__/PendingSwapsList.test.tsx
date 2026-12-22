import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PendingSwapsList from '../PendingSwapsList';
import {
	acceptAtomicSwapProposal,
	cancelAtomicSwapProposal,
	fetchUserAtomicSwapProposals,
} from '@/services/atomicSwap.service';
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
	fetchUserAtomicSwapProposals: vi.fn(),
	acceptAtomicSwapProposal: vi.fn(),
	cancelAtomicSwapProposal: vi.fn(),
}));
vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn(), transactionSuccess: vi.fn() },
}));

const ME = TEST_WALLET_ADDRESS;
const OTHER = TEST_CREATOR_ADDRESS;

const build = (
	id: string,
	overrides: Partial<AtomicSwapProposal> = {}
): AtomicSwapProposal => ({
	id,
	proposer: 'Someone',
	proposerAddress: OTHER,
	counterpartyAddress: ME,
	offeredKeyId: 'ada',
	offeredKeyName: 'Ada Keys',
	offeredAmount: 2,
	desiredKeyId: 'grace',
	desiredKeyName: 'Grace Keys',
	desiredAmount: 1,
	status: 'pending',
	createdAt: Date.now(),
	expiresAt: Date.now() + 3_600_000,
	...overrides,
});
const outgoing = (extra: Partial<AtomicSwapProposal> = {}) =>
	build('out', { proposerAddress: ME, counterpartyAddress: OTHER, ...extra });

function renderList(proposals?: AtomicSwapProposal[]) {
	renderWithProviders(
		<PendingSwapsList walletAddress={ME} proposals={proposals} />,
		{ wallet: { address: ME } }
	);
}

const card = (id: string) => within(screen.getByTestId(`swap-card-${id}`));

describe('PendingSwapsList (#1623)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(fetchUserAtomicSwapProposals).mockResolvedValue([]);
	});
	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it('loads, then shows both empty states', async () => {
		const deferred = createDeferred<AtomicSwapProposal[]>();
		vi.mocked(fetchUserAtomicSwapProposals).mockReturnValue(deferred.promise);
		renderList();
		expect(screen.getByText('Loading pending swaps…')).toBeInTheDocument();

		deferred.resolve([]);
		expect(
			await screen.findByText('No outgoing swap proposals.')
		).toBeInTheDocument();
		expect(
			screen.getByText('No incoming swap proposals.')
		).toBeInTheDocument();
	});

	it('splits proposals by direction and drops ones aimed at someone else', () => {
		renderList([
			outgoing(),
			build('in'),
			build('open', { counterpartyAddress: undefined }),
			build('foreign', { counterpartyAddress: 'GSOMEONEELSE' }),
		]);
		const out = within(screen.getByTestId('outgoing-swaps-list'));
		const incoming = within(screen.getByTestId('incoming-swaps-list'));
		expect(
			out.getByRole('heading', { name: 'Outgoing Proposals (1)' })
		).toBeInTheDocument();
		expect(out.getByTestId('swap-card-out')).toBeInTheDocument();
		expect(
			incoming.getByRole('heading', { name: 'Incoming Proposals (2)' })
		).toBeInTheDocument();
		expect(screen.queryByTestId('swap-card-foreign')).not.toBeInTheDocument();
		expect(screen.getByTestId('swap-card-in')).toHaveTextContent(
			'2 Ada Keys ↔ 1 Grace Keys'
		);
	});

	it('enables only the action each party may take', () => {
		renderList([outgoing(), build('in')]);
		expect(
			card('out').getByRole('button', { name: /cancel/i })
		).toBeEnabled();
		expect(
			card('out').getByRole('button', { name: /accept/i })
		).toBeDisabled();
		expect(
			card('in').getByRole('button', { name: /cancel/i })
		).toBeDisabled();
		expect(card('in').getByRole('button', { name: /accept/i })).toBeEnabled();
	});

	it('accepts an incoming proposal', async () => {
		vi.mocked(acceptAtomicSwapProposal).mockResolvedValue({
			transactionHash: 'abc123',
			proposal: build('in', { status: 'executed' }),
		});
		const user = userEvent.setup();
		renderList([build('in')]);
		await user.click(card('in').getByRole('button', { name: /accept/i }));
		await waitFor(() =>
			expect(showToast.transactionSuccess).toHaveBeenCalledOnce()
		);
		expect(acceptAtomicSwapProposal).toHaveBeenCalledExactlyOnceWith({
			proposalId: 'in',
			counterpartyAddress: ME,
		});
	});

	it('cancels an outgoing proposal', async () => {
		vi.mocked(cancelAtomicSwapProposal).mockResolvedValue({
			transactionHash: 'abc123',
			proposal: outgoing({ status: 'cancelled' }),
		});
		const user = userEvent.setup();
		renderList([outgoing()]);
		await user.click(card('out').getByRole('button', { name: /cancel/i }));
		await waitFor(() =>
			expect(showToast.transactionSuccess).toHaveBeenCalledOnce()
		);
		expect(cancelAtomicSwapProposal).toHaveBeenCalledExactlyOnceWith({
			proposalId: 'out',
			proposerAddress: ME,
		});
	});

	it('reports a failed accept and allows a retry', async () => {
		vi.mocked(acceptAtomicSwapProposal).mockRejectedValue(
			new Error('Swap already taken')
		);
		const user = userEvent.setup();
		renderList([build('in')]);
		await user.click(card('in').getByRole('button', { name: /accept/i }));
		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Swap already taken')
		);
		await waitFor(() =>
			expect(
				card('in').getByRole('button', { name: /accept/i })
			).toBeEnabled()
		);
	});

	it('counts down and expires a proposal in place', () => {
		vi.useFakeTimers();
		renderList([build('in', { expiresAt: Date.now() + 2_000 })]);
		expect(card('in').getByText('0m 2s')).toBeInTheDocument();
		expect(card('in').getByText('pending')).toBeInTheDocument();

		act(() => {
			vi.advanceTimersByTime(2_000);
		});

		expect(card('in').getByText('expired')).toBeInTheDocument();
		expect(
			card('in').getByRole('button', { name: /accept/i })
		).toBeDisabled();
	});
});
