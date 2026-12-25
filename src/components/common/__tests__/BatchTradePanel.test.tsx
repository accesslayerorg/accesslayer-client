import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BatchTradePanel from '../BatchTradePanel';
import { useBatchTradeMutation, useWalletHoldings } from '@/hooks/useWallet';
import { courseService } from '@/services/course.service';
import { getSimulatedActionState } from '@/utils/demoMode.utils';
import {
	buildCreator,
	createDeferred,
	renderWithProviders,
	TEST_WALLET_ADDRESS,
} from '@/test';

vi.mock('@/hooks/useWallet', () => ({
	useBatchTradeMutation: vi.fn(),
	useWalletHoldings: vi.fn(),
}));
vi.mock('@/services/course.service', () => ({
	courseService: { getCourses: vi.fn() },
}));
vi.mock('@/utils/demoMode.utils', async importOriginal => ({
	...(await importOriginal<typeof import('@/utils/demoMode.utils')>()),
	getSimulatedActionState: vi.fn(),
}));

const creators = [
	buildCreator({
		id: 'ada',
		title: 'Ada Keys',
		priceStroops: 10_000_000,
		protocolFeeBps: 500,
		creatorFeeBps: 500,
	}),
	buildCreator({ id: 'grace', title: 'Grace Keys', priceStroops: 20_000_000 }),
];
const mutateAsync = vi.fn();
const mockGetCourses = vi.mocked(courseService.getCourses);

function mockMutation(isPending = false) {
	vi.mocked(useBatchTradeMutation).mockReturnValue({
		mutateAsync,
		isPending,
	} as unknown as ReturnType<typeof useBatchTradeMutation>);
}

function mockBlocked(blockedReason: string | null) {
	vi.mocked(getSimulatedActionState).mockReturnValue({
		features: [],
		isSimulated: blockedReason !== null,
		isBlocked: blockedReason !== null,
		blockedReason,
	});
}

function renderPanel() {
	const onOpenChange = vi.fn();
	renderWithProviders(<BatchTradePanel open onOpenChange={onOpenChange} />, {
		wallet: { address: TEST_WALLET_ADDRESS },
	});
	return { user: userEvent.setup(), onOpenChange };
}

type User = ReturnType<typeof userEvent.setup>;

async function addOrder(
	user: User,
	creatorId: string,
	side: 'buy' | 'sell',
	quantity: number
) {
	await screen.findByRole('option', { name: 'Ada Keys' });
	await user.selectOptions(screen.getByLabelText('Creator key'), creatorId);
	await user.selectOptions(screen.getByLabelText('Trade side'), side);
	const amount = screen.getByLabelText('Order amount');
	await user.clear(amount);
	await user.type(amount, String(quantity));
	await user.click(screen.getByRole('button', { name: /^Add order/ }));
}

const valueOf = (label: string) =>
	screen.getByText(label).nextElementSibling?.textContent;
const execute = () => screen.getByRole('button', { name: 'Execute batch' });

describe('BatchTradePanel (#1623)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockMutation();
		mockBlocked(null);
		mockGetCourses.mockResolvedValue(creators);
		vi.mocked(useWalletHoldings).mockReturnValue({
			data: [{ creatorId: 'grace', quantity: 2 }],
		} as unknown as ReturnType<typeof useWalletHoldings>);
	});
	afterEach(cleanup);

	it('shows a loading note, then the available keys', async () => {
		const deferred = createDeferred<typeof creators>();
		mockGetCourses.mockReturnValue(deferred.promise);
		renderPanel();
		expect(screen.getByText('Loading creator keys…')).toBeInTheDocument();
		expect(execute()).toBeDisabled();
		deferred.resolve(creators);
		expect(
			await screen.findByRole('option', { name: 'Grace Keys' })
		).toBeInTheDocument();
	});

	it('totals buys and sells including fees', async () => {
		const { user } = renderPanel();
		await addOrder(user, 'ada', 'buy', 2);
		await addOrder(user, 'grace', 'sell', 1);

		expect(screen.getByText('Available: 2')).toBeInTheDocument();
		expect(valueOf('Estimated total fees')).toBe('0.40 XLM');
		expect(valueOf('Estimated buy cost')).toBe('2.20 XLM');
		expect(valueOf('Estimated sell proceeds')).toBe('1.80 XLM');
	});

	it('does not queue a sell above the held balance', async () => {
		const { user } = renderPanel();
		await addOrder(user, 'grace', 'sell', 3);
		expect(
			screen.queryByRole('button', { name: 'Remove' })
		).not.toBeInTheDocument();
		expect(execute()).toBeDisabled();
	});

	it('removes a queued order', async () => {
		const { user } = renderPanel();
		await addOrder(user, 'ada', 'buy', 1);
		await user.click(screen.getByRole('button', { name: 'Remove' }));
		expect(valueOf('Estimated buy cost')).toBe('0.00 XLM');
		expect(execute()).toBeDisabled();
	});

	it('submits the queue and shows the result of every order', async () => {
		mutateAsync.mockResolvedValue({
			results: [
				{
					creatorId: 'ada',
					side: 'buy',
					quantity: 2,
					success: true,
					transactionHash: 'hash-ada',
				},
				{
					creatorId: 'grace',
					side: 'sell',
					quantity: 1,
					success: false,
					error: 'Slippage exceeded',
				},
			],
		});
		const { user } = renderPanel();
		await addOrder(user, 'ada', 'buy', 2);
		await addOrder(user, 'grace', 'sell', 1);
		await user.click(execute());

		const results = await screen.findByRole('status');
		expect(mutateAsync).toHaveBeenCalledExactlyOnceWith({
			orders: [
				{
					creatorId: 'ada',
					side: 'buy',
					quantity: 2,
					slippageBps: 500,
					priceStroops: 10_000_000,
				},
				{
					creatorId: 'grace',
					side: 'sell',
					quantity: 1,
					slippageBps: 500,
					priceStroops: 20_000_000,
				},
			],
			max_total_slippage_bps: 500,
		});
		expect(results).toHaveTextContent(
			'Ada Keys · buy 2SimulatedSimulation reference: hash-ada'
		);
		expect(results).toHaveTextContent(
			'Grace Keys · sell 1FailedSlippage exceeded'
		);

		await user.click(screen.getByRole('button', { name: 'Edit orders' }));
		expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2);
	});

	it('disables execution while a batch is pending', async () => {
		mockMutation(true);
		const { user } = renderPanel();
		await addOrder(user, 'ada', 'buy', 1);
		expect(
			screen.getByRole('button', { name: 'Executing batch…' })
		).toBeDisabled();
	});

	it('blocks execution and says why outside demo mode', async () => {
		mockBlocked('Batch trading is not connected yet.');
		const { user } = renderPanel();
		await addOrder(user, 'ada', 'buy', 1);
		expect(execute()).toBeDisabled();
		expect(execute()).toHaveAttribute(
			'title',
			'Batch trading is not connected yet.'
		);
	});

	it('offers no keys when they fail to load', async () => {
		mockGetCourses.mockRejectedValue(new Error('500'));
		renderPanel();
		await waitFor(() =>
			expect(
				screen.queryByText('Loading creator keys…')
			).not.toBeInTheDocument()
		);
		expect(screen.queryByRole('option', { name: 'Ada Keys' })).toBeNull();
		expect(screen.getByRole('button', { name: /^Add order/ })).toBeDisabled();
	});

	it('discards the queue on close', async () => {
		const { user, onOpenChange } = renderPanel();
		await addOrder(user, 'ada', 'buy', 1);
		await user.click(screen.getAllByRole('button', { name: 'Close' })[0]);
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(
			screen.queryByRole('button', { name: 'Remove' })
		).not.toBeInTheDocument();
	});
});
