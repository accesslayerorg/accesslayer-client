import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DeclareDividendPanel from '../DeclareDividendPanel';
import { courseService, type KeyHolderEntry } from '@/services/course.service';
import { keyDividendService } from '@/services/keyDividend.service';
import type { DeclareDividendResult } from '@/types/keyDividend';
import { renderWithProviders } from '@/test';

const mocks = vi.hoisted(() => ({
	getHoldersPage: vi.fn(),
	declareDividend: vi.fn(),
	toastError: vi.fn(),
	toastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/course.service', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/course.service')>();
	return {
		...actual,
		courseService: {
			...actual.courseService,
			getHoldersPage: mocks.getHoldersPage,
		},
	};
});

vi.mock('@/services/keyDividend.service', () => ({
	keyDividendService: {
		declareDividend: mocks.declareDividend,
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		message: vi.fn(),
		success: vi.fn(),
		error: mocks.toastError,
		loading: vi.fn(),
		transactionSuccess: mocks.toastTransactionSuccess,
	},
}));

const KEY_ID = 'creator-1';
const CREATOR_WALLET =
	'GCREATORWALLETADDRESS000000000000000000000000000000000000';

// 12 holders with 780 keys total so the top-10 slice and the holder math are
// both exercised: the 12 holders hold 10, 9, ... 1 keys (descending).
const HOLDERS: KeyHolderEntry[] = Array.from({ length: 12 }, (_, index) => {
	const n = 12 - index;
	return {
		id: `h${n}`,
		displayName: `Holder ${n}`,
		walletAddress: `GHOLDER${String(n).padStart(2, '0')}000000000000000000000000000000000000000000000000`,
		keyCount: n,
	};
});

const RESULT: DeclareDividendResult = {
	success: true,
	dividendId: 'div-123',
	transactionHash: 'tx-declare-1',
	hash: 'tx-declare-1',
	explorerUrl: 'https://stellar.expert/explorer/testnet/tx/tx-declare-1',
	record: {
		dividendId: 'div-123',
		keyId: KEY_ID,
		totalAmount: 100,
		token: 'XLM',
		holderCount: 12,
		createdAt: 1_700_000_000_000,
		transactionHash: 'tx-declare-1',
	},
};

function renderPanel() {
	return renderWithProviders(
		<DeclareDividendPanel keyId={KEY_ID} wallet={CREATOR_WALLET} />,
		{ wallet: { address: CREATOR_WALLET, chainId: 84532 } }
	);
}

async function openModal() {
	fireEvent.click(screen.getByTestId('declare-dividend-open-button'));
	await waitFor(
		() =>
			expect(
				screen.getByTestId('declare-dividend-modal')
			).toBeInTheDocument(),
		{ timeout: 3_000 }
	);
}

async function waitForAllHolders() {
	await waitFor(
		() => {
			expect(
				screen.getByTestId('declare-dividend-total-holders')
			).toHaveTextContent('12');
		},
		{ timeout: 3_000 }
	);
}

describe('DeclareDividendPanel (#1657)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.getHoldersPage.mockResolvedValue({
			holders: HOLDERS,
			nextCursor: null,
		});
		mocks.declareDividend.mockResolvedValue(RESULT);
	});

	afterEach(() => {
		cleanup();
	});

	it('opens the declaration modal from the Declare Dividend button', async () => {
		renderPanel();

		expect(
			screen.getByTestId('declare-dividend-open-button')
		).toHaveTextContent('Declare Dividend');
		await openModal();

		expect(
			screen.getByTestId('declare-dividend-amount-input')
		).toBeInTheDocument();
		expect(
			screen.getByTestId('declare-dividend-token-select')
		).toBeInTheDocument();
	});

	it('validates the minimum dividend amount with an inline error', async () => {
		renderPanel();
		await openModal();
		await waitForAllHolders();

		const input = screen.getByTestId('declare-dividend-amount-input');
		fireEvent.change(input, { target: { value: '0.5' } });

		expect(
			screen.getByTestId('declare-dividend-amount-error')
		).toHaveTextContent('Minimum dividend is 1 XLM');
		expect(
			screen.getByTestId('declare-dividend-confirm-button')
		).toBeDisabled();

		fireEvent.change(input, { target: { value: '100' } });
		expect(
			screen.queryByTestId('declare-dividend-amount-error')
		).not.toBeInTheDocument();
		expect(
			screen.getByTestId('declare-dividend-confirm-button')
		).not.toBeDisabled();
	});

	it('shows the top 10 holders sorted by holding size with accurate pro-rata shares', async () => {
		renderPanel();
		await openModal();
		await waitForAllHolders();

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '100' },
		});

		const rows = screen.getAllByTestId(/^declare-dividend-preview-row-/);
		expect(rows).toHaveLength(10);

		// Total keys: 12 + 11 + ... + 1 = 78. Top holder has 12 keys.
		// 100 * 12 / 78 = 15.38, second holder: 100 * 11 / 78 = 14.10
		expect(rows[0]).toHaveAttribute(
			'data-testid',
			`declare-dividend-preview-row-${HOLDERS[0].walletAddress}`
		);
		expect(
			screen.getByTestId(
				`declare-dividend-preview-amount-${HOLDERS[0].walletAddress}`
			)
		).toHaveTextContent('15.38 XLM');
		expect(
			screen.getByTestId(
				`declare-dividend-preview-amount-${HOLDERS[1].walletAddress}`
			)
		).toHaveTextContent('14.10 XLM');

		// The two smallest holders (1 and 2 keys) fall outside the top 10.
		expect(
			screen.queryByTestId(
				`declare-dividend-preview-row-${HOLDERS[10].walletAddress}`
			)
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId(
				`declare-dividend-preview-row-${HOLDERS[11].walletAddress}`
			)
		).not.toBeInTheDocument();
	});

	it('shows the total holder count and estimated average share below the preview', async () => {
		renderPanel();
		await openModal();
		await waitForAllHolders();

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '120' },
		});

		expect(
			screen.getByTestId('declare-dividend-total-holders')
		).toHaveTextContent('12');
		// 120 / 12 holders = 10 per holder
		expect(
			screen.getByTestId('declare-dividend-average-share')
		).toHaveTextContent('10.00 XLM');
	});

	it('recomputes the preview and average share when the token changes', async () => {
		renderPanel();
		await openModal();
		await waitForAllHolders();

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '120' },
		});
		fireEvent.change(screen.getByTestId('declare-dividend-token-select'), {
			target: { value: 'USDC' },
		});

		expect(
			screen.getByTestId('declare-dividend-average-share')
		).toHaveTextContent('10.00 USDC');
		expect(
			screen.getByTestId(
				`declare-dividend-preview-amount-${HOLDERS[0].walletAddress}`
			)
		).toHaveTextContent('USDC');
	});

	it('submits total_amount and token on confirm and shows the returned dividend_id', async () => {
		renderPanel();
		await openModal();
		await waitForAllHolders();

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '100' },
		});
		fireEvent.click(screen.getByTestId('declare-dividend-confirm-button'));

		await waitFor(
			() => {
				expect(keyDividendService.declareDividend).toHaveBeenCalledWith(
					KEY_ID,
					{
						total_amount: 100,
						token: 'XLM',
						wallet: CREATOR_WALLET,
					}
				);
			},
			{ timeout: 3_000 }
		);

		await waitFor(
			() => {
				expect(
					screen.getByTestId('declare-dividend-success')
				).toBeInTheDocument();
			},
			{ timeout: 3_000 }
		);
		expect(screen.getByTestId('dividend-success-id')).toHaveTextContent(
			'div-123'
		);
	});

	it('keeps the modal open and shows an inline error when submission fails', async () => {
		mocks.declareDividend.mockRejectedValueOnce(
			new Error('The server did not return a dividend_id.')
		);
		renderPanel();
		await openModal();
		await waitForAllHolders();

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '100' },
		});
		fireEvent.click(screen.getByTestId('declare-dividend-confirm-button'));

		await waitFor(
			() => {
				expect(
					screen.getByTestId('declare-dividend-submit-error')
				).toHaveTextContent('The server did not return a dividend_id.');
			},
			{ timeout: 3_000 }
		);
		expect(screen.getByTestId('declare-dividend-modal')).toBeInTheDocument();
		expect(
			screen.queryByTestId('declare-dividend-success')
		).not.toBeInTheDocument();
	});

	it('shows an empty state and disables confirming when the key has no holders', async () => {
		mocks.getHoldersPage.mockResolvedValue({ holders: [], nextCursor: null });
		renderPanel();
		await openModal();

		await waitFor(
			() => {
				expect(
					screen.getByTestId('declare-dividend-preview-empty')
				).toHaveTextContent('No key holders yet');
			},
			{ timeout: 3_000 }
		);

		fireEvent.change(screen.getByTestId('declare-dividend-amount-input'), {
			target: { value: '100' },
		});
		expect(
			screen.getByTestId('declare-dividend-confirm-button')
		).toBeDisabled();
	});

	it('shows an error state with retry when holders fail to load', async () => {
		mocks.getHoldersPage
			.mockRejectedValueOnce(new Error('network'))
			.mockResolvedValueOnce({ holders: HOLDERS, nextCursor: null });
		renderPanel();
		await openModal();

		await waitFor(
			() => {
				expect(
					screen.getByTestId('declare-dividend-preview-error')
				).toBeInTheDocument();
			},
			{ timeout: 3_000 }
		);

		fireEvent.click(screen.getByTestId('declare-dividend-retry-button'));

		await waitFor(
			() => {
				expect(
					screen.getByTestId('declare-dividend-total-holders')
				).toHaveTextContent('12');
			},
			{ timeout: 3_000 }
		);
	});

	it('pages through holders until every holder is loaded before computing totals', async () => {
		mocks.getHoldersPage
			.mockResolvedValueOnce({
				holders: HOLDERS.slice(0, 6),
				nextCursor: 'page-2',
			})
			.mockResolvedValueOnce({
				holders: HOLDERS.slice(6),
				nextCursor: null,
			});

		renderPanel();
		await openModal();
		await waitForAllHolders();

		expect(courseService.getHoldersPage).toHaveBeenCalledTimes(2);
		expect(
			screen.getByTestId('declare-dividend-total-holders')
		).toHaveTextContent('12');
	});
});
