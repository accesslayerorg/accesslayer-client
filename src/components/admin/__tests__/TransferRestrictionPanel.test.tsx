import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TransferRestrictionPanel from '@/components/admin/TransferRestrictionPanel';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';
import type { WhitelistEntry } from '@/services/creatorWhitelist.service';

const ADDR_1 = 'GBZXN7PIRZGNMHGA72W2DISDGFICRHDEG644GQNDYAWXCVFD3FYMVWAC';
const ADDR_2 = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';
const ADDR_3 = 'GCKFBEIYV2U22IO2GUOWGQPTZXCOTIZPGWFFSUK2BUMDHQIBNXFHZU4P';

const INITIAL_ENTRIES: WhitelistEntry[] = [
	{ walletAddress: ADDR_1, addedAt: '2026-09-27T10:00:00.000Z' },
	{ walletAddress: ADDR_2, addedAt: '2026-09-27T11:00:00.000Z' },
];

function renderPanel(
	overrides: Partial<ComponentProps<typeof TransferRestrictionPanel>> = {}
) {
	const onAddAddresses = vi.fn().mockResolvedValue(undefined);
	const onRemoveAddress = vi.fn().mockResolvedValue(undefined);
	const onSaveTransferLock = vi.fn().mockResolvedValue(undefined);

	const result = render(
		<TransferRestrictionPanel
			creatorId="creator-1"
			allowlist={INITIAL_ENTRIES}
			allowlistEnabled={true}
			transferLockSeconds={0}
			onAddAddresses={onAddAddresses}
			onRemoveAddress={onRemoveAddress}
			onSaveTransferLock={onSaveTransferLock}
			{...overrides}
		/>
	);

	return { ...result, onAddAddresses, onRemoveAddress, onSaveTransferLock };
}

describe('TransferRestrictionPanel (#1674)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
		vi.spyOn(
			creatorKeysContractService,
			'add_to_whitelist'
		).mockResolvedValue({
			success: true,
			addresses: [ADDR_3],
		});
		vi.spyOn(
			creatorKeysContractService,
			'remove_from_whitelist'
		).mockResolvedValue({ success: true, address: ADDR_1 });
		vi.spyOn(
			creatorKeysContractService,
			'set_transfer_lock'
		).mockResolvedValue({
			success: true,
			transfer_lock_seconds: 3600,
		});
	});

	it('renders the transfer allowlist table with each wallet and added date', () => {
		renderPanel();

		expect(
			screen.getByTestId('transfer-allowlist-table')
		).toBeInTheDocument();
		expect(
			screen.getByTestId(`transfer-allowlist-row-${ADDR_1}`)
		).toBeInTheDocument();
		expect(
			screen.getByTestId(`transfer-allowlist-row-${ADDR_2}`)
		).toBeInTheDocument();

		const dates = screen.getAllByTestId('transfer-allowlist-date-added');
		expect(dates).toHaveLength(2);
		expect(dates[0]).toHaveTextContent(/Sep|September/);
	});

	it('shows an empty state when the transfer allowlist has no wallets', () => {
		renderPanel({ allowlist: [] });
		expect(
			screen.getByTestId('transfer-allowlist-empty-state')
		).toBeInTheDocument();
	});

	it('validates and confirms adding a wallet before updating the allowlist', async () => {
		const { onAddAddresses } = renderPanel();

		const input = screen.getByTestId('transfer-allowlist-address-input');
		const addButton = screen.getByTestId('transfer-allowlist-add-button');

		fireEvent.change(input, {
			target: { value: '0x71C8418320499D23b0B27B54714659b85c1F7c2b' },
		});
		fireEvent.click(addButton);
		expect(
			screen.getByTestId('transfer-allowlist-address-error')
		).toHaveTextContent(/invalid stellar address format/i);
		expect(onAddAddresses).not.toHaveBeenCalled();

		fireEvent.change(input, { target: { value: ADDR_1 } });
		fireEvent.click(addButton);
		expect(
			screen.getByTestId('transfer-allowlist-address-error')
		).toHaveTextContent(/already on the transfer allowlist/i);

		fireEvent.change(input, { target: { value: ADDR_3 } });
		fireEvent.click(addButton);

		expect(
			screen.getByTestId('add-transfer-wallet-modal')
		).toBeInTheDocument();
		expect(onAddAddresses).not.toHaveBeenCalled();

		fireEvent.click(screen.getByTestId('confirm-add-transfer-wallet-btn'));

		await waitFor(() => {
			expect(onAddAddresses).toHaveBeenCalledWith([ADDR_3]);
		});
		expect(creatorKeysContractService.add_to_whitelist).toHaveBeenCalledWith({
			creatorId: 'creator-1',
			address: ADDR_3,
			addresses: [ADDR_3],
		});
	});

	it('cancels an add without updating and requires confirmation before removing a wallet', async () => {
		const { onRemoveAddress } = renderPanel();

		fireEvent.change(screen.getByTestId('transfer-allowlist-address-input'), {
			target: { value: ADDR_3 },
		});
		fireEvent.click(screen.getByTestId('transfer-allowlist-add-button'));
		fireEvent.click(screen.getByTestId('cancel-add-transfer-wallet-btn'));
		await waitFor(() => {
			expect(
				screen.queryByTestId('add-transfer-wallet-modal')
			).not.toBeInTheDocument();
		});

		fireEvent.click(
			screen.getByTestId(`transfer-allowlist-remove-${ADDR_1}`)
		);
		expect(
			screen.getByTestId('remove-transfer-wallet-modal')
		).toBeInTheDocument();
		expect(onRemoveAddress).not.toHaveBeenCalled();

		fireEvent.click(screen.getByTestId('cancel-remove-transfer-wallet-btn'));
		await waitFor(() => {
			expect(
				screen.queryByTestId('remove-transfer-wallet-modal')
			).not.toBeInTheDocument();
		});
		expect(onRemoveAddress).not.toHaveBeenCalled();

		fireEvent.click(
			screen.getByTestId(`transfer-allowlist-remove-${ADDR_1}`)
		);
		fireEvent.click(screen.getByTestId('confirm-remove-transfer-wallet-btn'));

		await waitFor(() => {
			expect(onRemoveAddress).toHaveBeenCalledWith(ADDR_1);
		});
		expect(
			creatorKeysContractService.remove_from_whitelist
		).toHaveBeenCalledWith({
			creatorId: 'creator-1',
			address: ADDR_1,
		});
	});

	it('saves the configured transfer lock duration', async () => {
		const { onSaveTransferLock } = renderPanel({ transferLockSeconds: 60 });

		const input = screen.getByTestId('transfer-lock-input');
		expect(input).toHaveValue(60);

		fireEvent.change(input, { target: { value: '3600' } });
		fireEvent.click(screen.getByTestId('save-transfer-lock-btn'));

		await waitFor(() => {
			expect(onSaveTransferLock).toHaveBeenCalledWith(3600);
		});
		expect(creatorKeysContractService.set_transfer_lock).toHaveBeenCalledWith(
			{
				creatorId: 'creator-1',
				transferLockSeconds: 3600,
			}
		);
	});

	it('rejects negative or non-integer transfer lock values', () => {
		const { onSaveTransferLock } = renderPanel();

		fireEvent.change(screen.getByTestId('transfer-lock-input'), {
			target: { value: '-5' },
		});
		fireEvent.click(screen.getByTestId('save-transfer-lock-btn'));

		expect(screen.getByTestId('transfer-lock-error')).toHaveTextContent(
			/whole number of seconds/i
		);
		expect(onSaveTransferLock).not.toHaveBeenCalled();
	});

	it('syncs the input when refreshed transfer lock metadata arrives', () => {
		const { rerender } = renderPanel({ transferLockSeconds: 0 });

		expect(screen.getByTestId('transfer-lock-input')).toHaveValue(0);

		rerender(
			<TransferRestrictionPanel
				creatorId="creator-1"
				allowlist={INITIAL_ENTRIES}
				allowlistEnabled={true}
				transferLockSeconds={1800}
				onAddAddresses={vi.fn()}
				onRemoveAddress={vi.fn()}
				onSaveTransferLock={vi.fn()}
			/>
		);

		expect(screen.getByTestId('transfer-lock-input')).toHaveValue(1800);
	});
});
