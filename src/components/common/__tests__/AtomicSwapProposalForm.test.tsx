import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AtomicSwapProposalForm } from '../AtomicSwapProposalForm';
import { createAtomicSwapProposal } from '@/services/atomicSwap.service';
import { fetchWalletHoldings } from '@/services/wallet.service';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import showToast from '@/utils/toast.util';
import {
	buildCreator,
	createDeferred,
	renderWithProviders,
	TEST_CREATOR_ADDRESS,
	TEST_WALLET_ADDRESS,
} from '@/test';
import type { AtomicSwapProposal } from '@/types/atomicSwap';

vi.mock('@/services/atomicSwap.service', async importOriginal => ({
	...(await importOriginal<typeof import('@/services/atomicSwap.service')>()),
	createAtomicSwapProposal: vi.fn(),
}));
vi.mock('@/services/wallet.service', async importOriginal => ({
	...(await importOriginal<typeof import('@/services/wallet.service')>()),
	fetchWalletHoldings: vi.fn(),
}));
vi.mock('@/utils/clipboard.utils', () => ({ copyTextToClipboard: vi.fn() }));
vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn(), transactionSuccess: vi.fn() },
}));

const creators = [
	buildCreator({ id: 'ada', title: 'Ada Keys' }),
	buildCreator({ id: 'grace', title: 'Grace Keys', creatorShareSupply: 50 }),
];

const proposal: AtomicSwapProposal = {
	id: 'swap_1',
	proposer: 'Current User',
	proposerAddress: TEST_WALLET_ADDRESS,
	offeredKeyId: 'ada',
	offeredKeyName: 'Ada Keys',
	offeredAmount: 2,
	desiredKeyId: 'grace',
	desiredKeyName: 'Grace Keys',
	desiredAmount: 1,
	status: 'pending',
	createdAt: 0,
	expiresAt: 3_600_000,
};

const mockCreate = vi.mocked(createAtomicSwapProposal);

async function renderForm() {
	const onOpenChange = vi.fn();
	renderWithProviders(
		<AtomicSwapProposalForm
			open
			onOpenChange={onOpenChange}
			creators={creators}
			walletAddress={TEST_WALLET_ADDRESS}
		/>,
		{ wallet: { address: TEST_WALLET_ADDRESS } }
	);
	await screen.findByRole('option', { name: 'Ada Keys (3 held)' });
	return { user: userEvent.setup(), onOpenChange };
}

type User = ReturnType<typeof userEvent.setup>;

async function chooseKeys(user: User) {
	await user.selectOptions(screen.getByLabelText('Key to offer'), 'ada');
	await user.selectOptions(screen.getByLabelText('Key you want'), 'grace');
}

async function setDesired(user: User, amount: string) {
	const input = screen.getByLabelText('Amount wanted');
	await user.clear(input);
	await user.type(input, amount);
	await user.tab();
}

async function setOffered(user: User, amount: string) {
	const input = screen.getByLabelText('Amount to offer');
	await user.clear(input);
	await user.type(input, amount);
	await user.tab();
}

const createButton = () =>
	screen.getByRole('button', { name: /create proposal/i });

describe('AtomicSwapProposalForm (#1623)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(fetchWalletHoldings).mockResolvedValue([
			{ creatorId: 'ada', quantity: 3 },
			{ creatorId: 'grace', quantity: 0 },
		]);
		vi.mocked(copyTextToClipboard).mockResolvedValue(undefined);
		mockCreate.mockResolvedValue(proposal);
	});
	afterEach(cleanup);

	it('offers only held keys and never the same key on both sides', async () => {
		const { user } = await renderForm();
		const offered = within(screen.getByLabelText('Key to offer'));
		expect(offered.getAllByRole('option').map(o => o.textContent)).toEqual([
			'Select a key you own',
			'Ada Keys (3 held)',
		]);
		expect(createButton()).toBeDisabled();

		await user.selectOptions(screen.getByLabelText('Key to offer'), 'ada');
		const desired = within(screen.getByLabelText('Key you want'));
		expect(desired.getAllByRole('option').map(o => o.textContent)).toEqual([
			'Select a key you want',
			'Grace Keys (50 supply)',
		]);
	});

	it('submits the proposal and shares its link', async () => {
		const { user, onOpenChange } = await renderForm();
		await chooseKeys(user);
		await setOffered(user, '2');
		// Ada and Grace both trade at 10 XLM, so two keys for two keys is at par.
		await setDesired(user, '2');
		await user.type(
			screen.getByLabelText('Counterparty wallet address'),
			` ${TEST_CREATOR_ADDRESS} `
		);
		expect(screen.getAllByText('2 keys')).toHaveLength(2);
		expect(screen.getByText('Expires in 1 hour')).toBeInTheDocument();

		await user.click(createButton());

		const dialog = await screen.findByRole('dialog', {
			name: 'Proposal Created',
		});
		expect(mockCreate).toHaveBeenCalledExactlyOnceWith({
			proposerAddress: TEST_WALLET_ADDRESS,
			offeredKeyId: 'ada',
			offeredKeyName: 'Ada Keys',
			offeredAmount: 2,
			desiredKeyId: 'grace',
			desiredKeyName: 'Grace Keys',
			desiredAmount: 2,
			counterpartyAddress: TEST_CREATOR_ADDRESS,
			expiryHours: 1,
		});
		const url = `${window.location.origin}/swap/swap_1`;
		expect(within(dialog).getByLabelText('Proposal share link')).toHaveValue(
			url
		);

		await user.click(
			within(dialog).getByRole('button', { name: 'Copy link to clipboard' })
		);
		expect(copyTextToClipboard).toHaveBeenCalledWith(url);
		expect(showToast.success).toHaveBeenCalledWith('Link copied');

		await user.click(within(dialog).getByRole('button', { name: 'Done' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('reports a failed copy', async () => {
		vi.mocked(copyTextToClipboard).mockRejectedValue(new Error('denied'));
		const { user } = await renderForm();
		await chooseKeys(user);
		await user.click(createButton());
		await user.click(
			await screen.findByRole('button', { name: 'Copy Again' })
		);
		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Copy failed')
		);
	});

	it.each([
		['4', 'You only have 3 Ada Keys'],
		['0', 'Amount must be greater than zero'],
	])('rejects an offer of %s', async (amount, message) => {
		const { user } = await renderForm();
		await chooseKeys(user);
		await setOffered(user, amount);
		expect(screen.getByRole('alert')).toHaveTextContent(message);
		expect(
			screen.getByLabelText('Amount to offer')
		).toHaveAccessibleDescription(message);
		expect(createButton()).toBeDisabled();
	});

	it('rejects the own wallet as counterparty, ignoring case', async () => {
		const { user } = await renderForm();
		await chooseKeys(user);
		await user.type(
			screen.getByLabelText('Counterparty wallet address'),
			TEST_WALLET_ADDRESS.toLowerCase()
		);
		await user.tab();
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Counterparty cannot be your own wallet address'
		);
		expect(createButton()).toBeDisabled();
	});

	it('rejects an expiry beyond a week', async () => {
		const { user } = await renderForm();
		await chooseKeys(user);
		// The field starts at 1, so typing makes 169.
		await user.type(
			screen.getByLabelText('Proposal expires in (hours)'),
			'69'
		);
		await user.tab();
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Expiry must be between 1 and 168 hours'
		);
		expect(createButton()).toBeDisabled();
	});

	it('locks the form while the proposal is being created', async () => {
		const deferred = createDeferred<AtomicSwapProposal>();
		mockCreate.mockReturnValue(deferred.promise);
		const { user } = await renderForm();
		await chooseKeys(user);
		await user.click(createButton());

		await waitFor(() =>
			expect(screen.getByLabelText('Key to offer')).toBeDisabled()
		);
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

		deferred.resolve(proposal);
		expect(
			await screen.findByRole('dialog', { name: 'Proposal Created' })
		).toBeInTheDocument();
	});

	it('blocks a proposal whose legs are far apart in value (#1650)', async () => {
		const { user } = await renderForm();
		await chooseKeys(user);
		// 2 Ada Keys (20 XLM) for 1 Grace Key (10 XLM) is a 100% deviation.
		await setOffered(user, '2');
		await user.type(
			screen.getByLabelText('Counterparty wallet address'),
			TEST_CREATOR_ADDRESS
		);

		const preview = screen.getByTestId('swap-parity-preview');
		expect(preview).toHaveTextContent('Parity deviation 100.00%');
		expect(preview).toHaveTextContent('above the 5.00% tolerance');
		expect(screen.getByTestId('swap-parity-blocked')).toHaveTextContent(
			'within 5.00% of equal value'
		);
		expect(createButton()).toBeDisabled();
		expect(mockCreate).not.toHaveBeenCalled();
	});

	it('allows a proposal whose legs are at par (#1650)', async () => {
		const { user } = await renderForm();
		await chooseKeys(user);
		await setOffered(user, '2');
		await setDesired(user, '2');

		expect(screen.getByTestId('swap-parity-preview')).toHaveTextContent(
			'both sides are equal value'
		);
		expect(screen.queryByTestId('swap-parity-blocked')).not.toBeInTheDocument();
		expect(createButton()).toBeEnabled();
	});

	it('keeps the entered swap when creation fails', async () => {
		mockCreate.mockRejectedValue(new Error('Swap service down'));
		const { user } = await renderForm();
		await chooseKeys(user);
		await user.click(createButton());

		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Swap service down')
		);
		expect(
			screen.queryByRole('dialog', { name: 'Proposal Created' })
		).not.toBeInTheDocument();
		expect(screen.getByLabelText('Key to offer')).toHaveValue('ada');
	});
});
