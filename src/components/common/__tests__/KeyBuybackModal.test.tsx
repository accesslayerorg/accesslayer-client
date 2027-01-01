import { screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import type { ComponentProps } from 'react';
import KeyBuybackModal, {
	DEFAULT_BUYBACK_TERMS,
} from '@/components/common/KeyBuybackModal';
import * as keyBuybackHooks from '@/hooks/useKeyBuyback';
import { buildKeyBuybackInfo, renderWithProviders } from '@/test';

const demo = vi.hoisted(() => ({ mode: true }));

vi.mock('@/utils/env.utils', async importOriginal => {
	const actual = await importOriginal<typeof import('@/utils/env.utils')>();
	return {
		env: {
			...actual.env,
			get VITE_DEMO_MODE() {
				return demo.mode;
			},
		},
	};
});

vi.mock('@/utils/clipboard.utils', () => ({
	copyTextToClipboard: vi.fn().mockResolvedValue(undefined),
}));

describe('KeyBuybackModal (#923)', () => {
	const mockMutateAsync = vi.fn();

	afterEach(() => {
		demo.mode = true;
	});

	beforeEach(() => {
		vi.clearAllMocks();

		// Mock the mutation hook
		vi.spyOn(keyBuybackHooks, 'useSubmitKeyBuybackMutation').mockReturnValue({
			mutateAsync: mockMutateAsync,
			isPending: false,
		} as unknown as ReturnType<
			typeof keyBuybackHooks.useSubmitKeyBuybackMutation
		>);

		// Mock the query hook
		vi.spyOn(keyBuybackHooks, 'useKeyBuyback').mockReturnValue({
			data: buildKeyBuybackInfo({
				keyId: 'creator-dep-1',
				terms: 'Contract guaranteed buyback terms.',
			}),
			isLoading: false,
		} as unknown as ReturnType<typeof keyBuybackHooks.useKeyBuyback>);
	});

	const renderModal = (
		props: Partial<ComponentProps<typeof KeyBuybackModal>> = {}
	) => {
		const defaultProps = {
			open: true,
			onOpenChange: vi.fn(),
			creatorId: 'creator-dep-1',
			creatorTitle: 'Maya Lin',
			holdingsCount: 10,
			buybackPriceStroops: 2_500_000,
			expiryDate: '2026-12-31T23:59:59Z',
			terms: 'Guaranteed settlement at 0.25 XLM per key.',
			userAddress: 'GWALLET123',
			onSettled: vi.fn(),
			...props,
		};

		return {
			...renderWithProviders(<KeyBuybackModal {...defaultProps} />),
			props: defaultProps,
		};
	};

	it('renders confirmation modal with correct breakdown and terms', () => {
		renderModal();

		expect(screen.getByTestId('key-buyback-modal')).toBeInTheDocument();
		expect(screen.getByText('Confirm Key Buyback')).toBeInTheDocument();
		expect(screen.getByTestId('buyback-quantity-input')).toHaveValue(10);
		expect(screen.getByText('0.25 XLM')).toBeInTheDocument();
		expect(screen.getByText('2.50 XLM')).toBeInTheDocument();
		expect(screen.getByTestId('buyback-terms')).toHaveTextContent(
			DEFAULT_BUYBACK_TERMS
		);
		expect(screen.getByTestId('demo-data-banner')).toBeInTheDocument();
		expect(screen.getByTestId('confirm-buyback-button')).toBeEnabled();
	});

	it('calls onOpenChange(false) when Cancel is clicked', () => {
		const onOpenChange = vi.fn();
		renderModal({ onOpenChange });

		fireEvent.click(screen.getByTestId('cancel-buyback-button'));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('submits buyback on confirm and displays post-buyback settlement receipt', async () => {
		const onSettled = vi.fn();
		const mockReceipt = {
			txHash: '0x1234567890abcdef1234567890abcdef',
			creatorId: 'creator-dep-1',
			quantity: 10,
			buybackPriceStroops: 2_500_000,
			totalPayoutStroops: 25_000_000,
			settledAt: '2026-09-25T12:00:00Z',
			simulated: true as const,
		};

		mockMutateAsync.mockResolvedValue(mockReceipt);

		const { props } = renderModal({ onSettled });

		fireEvent.click(screen.getByTestId('confirm-buyback-button'));

		expect(mockMutateAsync).toHaveBeenCalledWith({
			creatorId: 'creator-dep-1',
			quantity: 10,
			buybackPriceStroops: 2_500_000,
		});

		await waitFor(() => {
			expect(
				screen.getByTestId('buyback-settlement-confirmed')
			).toHaveTextContent('Simulated Exit Complete');
		});

		const receipt = screen.getByTestId('buyback-settlement-receipt');
		expect(receipt).toBeInTheDocument();
		expect(receipt).toHaveTextContent('2.50 XLM');
		expect(receipt).toHaveTextContent('10');
		expect(receipt).toHaveTextContent('0.25 XLM');
		expect(receipt).toHaveTextContent(mockReceipt.txHash);
		expect(receipt).toHaveTextContent('Simulated');
		expect(receipt).toHaveTextContent(
			'Simulated exit applied locally. 0 keys remaining in this demo portfolio view.'
		);

		expect(onSettled).toHaveBeenCalledWith(mockReceipt);

		fireEvent.click(screen.getByTestId('buyback-done-button'));
		expect(props.onOpenChange).toHaveBeenCalledWith(false);
	});

	it('computes simulated proceeds for a partial exit and shows remaining keys', async () => {
		const onSettled = vi.fn();
		mockMutateAsync.mockResolvedValue({
			txHash: '0xpartial',
			creatorId: 'creator-dep-1',
			quantity: 4,
			buybackPriceStroops: 2_500_000,
			totalPayoutStroops: 10_000_000,
			settledAt: '2026-09-25T12:00:00Z',
			simulated: true as const,
		});

		renderModal({ holdingsCount: 6, onSettled });

		fireEvent.change(screen.getByTestId('buyback-quantity-input'), {
			target: { value: '4' },
		});
		expect(screen.getByTestId('buyback-total-proceeds')).toHaveTextContent(
			'1.00 XLM'
		);

		fireEvent.click(screen.getByTestId('confirm-buyback-button'));
		expect(mockMutateAsync).toHaveBeenCalledWith({
			creatorId: 'creator-dep-1',
			quantity: 4,
			buybackPriceStroops: 2_500_000,
		});

		await waitFor(() => {
			expect(
				screen.getByTestId('buyback-settlement-receipt')
			).toHaveTextContent(
				'Simulated exit applied locally. 2 keys remaining in this demo portfolio view.'
			);
		});
	});

	it('disables confirmation and surfaces the blocked reason outside demo mode', () => {
		demo.mode = false;
		renderModal();

		expect(screen.getByTestId('confirm-buyback-button')).toBeDisabled();
		expect(screen.getByTestId('buyback-blocked-reason')).toHaveTextContent(
			'Key buybacks is not connected to the network yet, so this action is disabled.'
		);
		fireEvent.click(screen.getByTestId('confirm-buyback-button'));
		expect(mockMutateAsync).not.toHaveBeenCalled();
	});
});
