import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LandingPage from '@/pages/LandingPage';
import { useBatchBuyStore } from '@/hooks/useBatchBuyStore';
import { courseService } from '@/services/course.service';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';
import showToast from '@/utils/toast.util';

vi.mock('wagmi', () => ({ useAccount: vi.fn(() => ({ address: undefined, isConnected: false })) }));
vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
		isConnected: true,
		loading: false,
		activeSigner: { type: 'extension', getPublicKey: vi.fn(), sign: vi.fn() },
	}),
}));
vi.mock('@/services/course.service', () => ({ courseService: { getCourses: vi.fn() } }));
vi.mock('@/services/creatorKeysContract.service', () => ({
	creatorKeysContractService: { batchBuyKeys: vi.fn() },
}));
vi.mock('@/utils/toast.util', () => ({
	default: { message: vi.fn(), success: vi.fn(), error: vi.fn(), loading: vi.fn(), transactionSuccess: vi.fn() },
}));

describe('LandingPage batch purchase (#1552)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(courseService.getCourses).mockResolvedValue([]);
		useBatchBuyStore.getState().clearBasket();
		useBatchBuyStore.getState().addItem({ creatorId: 'c1', creatorName: 'Alice', priceStroops: 1000 });
		useBatchBuyStore.getState().addItem({ creatorId: 'c2', creatorName: 'Bob', priceStroops: 2000 });
	});
	afterEach(() => cleanup());

	const openConfirmAndSubmit = async () => {
		const user = userEvent.setup();
		render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><LandingPage /></MemoryRouter></QueryClientProvider>);
		await user.click(screen.getByRole('button', { name: /basket/i }));
		await user.click(screen.getByRole('button', { name: /checkout/i }));
		await user.click(screen.getByRole('button', { name: /confirm/i }));
	};

	it('submits real batch transaction, links real hash, and clears basket', async () => {
		vi.mocked(creatorKeysContractService.batchBuyKeys).mockResolvedValue({
			hash: 'real-tx-hash-999',
			results: [{ creatorId: 'c1', creatorName: 'Alice', success: true }, { creatorId: 'c2', creatorName: 'Bob', success: true }],
		});
		await openConfirmAndSubmit();
		await waitFor(() => expect(showToast.transactionSuccess).toHaveBeenCalledWith(
			'Batch purchase confirmed!',
			'Purchased keys for Alice, Bob.',
			'real-tx-hash-999',
			expect.stringContaining('real-tx-hash-999')
		));
		expect(useBatchBuyStore.getState().items).toHaveLength(0);
	});

	it('retains failed items on partial batch failure', async () => {
		vi.mocked(creatorKeysContractService.batchBuyKeys).mockResolvedValue({
			hash: 'partial-tx-123',
			results: [{ creatorId: 'c1', creatorName: 'Alice', success: true }, { creatorId: 'c2', creatorName: 'Bob', success: false, error: 'Slippage' }],
		});
		await openConfirmAndSubmit();
		await waitFor(() => expect(showToast.error).toHaveBeenCalledWith(expect.stringContaining('Partial batch success')));
		expect(useBatchBuyStore.getState().items.map(i => i.creatorId)).toEqual(['c2']);
	});
});
