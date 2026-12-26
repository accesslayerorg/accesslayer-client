import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDisconnect } from 'wagmi';
import { renderWithProviders } from '@/test';
import { WalletStatusChip } from '../WalletStatusChip';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/utils/toast.util', () => ({ default: toast }));

const copyTextToClipboard = vi.hoisted(() => vi.fn());
vi.mock('@/utils/clipboard.utils', () => ({ copyTextToClipboard }));

vi.mock('@/lib/web3/format', () => ({
	shortenAddress: (addr: string) => `${addr.slice(0, 4)}...${addr.slice(-4)}`,
}));

vi.mock('@/lib/web3/network', () => ({
	describeNetwork: (chainId: number) =>
		chainId === 999
			? { label: 'Unknown', kind: 'unsupported', badgeClass: 'badge-unsupported' }
			: { label: 'Testnet', kind: 'supported', badgeClass: 'badge-ok' },
}));

describe('WalletStatusChip', () => {
	const disconnect = vi.fn();
	const address = 'GABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEFGH';

	beforeEach(() => {
		vi.clearAllMocks();
		copyTextToClipboard.mockResolvedValue(undefined);
		vi.mocked(useDisconnect).mockReturnValue({ disconnect } as unknown as ReturnType<typeof useDisconnect>);
	});

	it('renders connect link when disconnected', () => {
		renderWithProviders(<WalletStatusChip />, { wallet: null });
		const link = screen.getByRole('link', { name: 'Connect Wallet' });
		expect(link).toHaveAttribute('href', '/connect');
	});

	it('renders wallet menu and supports copy/disconnect actions', async () => {
		renderWithProviders(<WalletStatusChip />, {
			wallet: { address, isConnected: true, chainId: 1 },
		});

		const trigger = screen.getByRole('button', { name: /Open wallet menu/i });
		expect(trigger).toHaveTextContent('GABC...EFGH');
		expect(trigger).toHaveTextContent('Testnet');

		fireEvent.pointerDown(trigger);
		fireEvent.click(trigger);

		fireEvent.click(await screen.findByText('Copy address'));
		await waitFor(() => {
			expect(copyTextToClipboard).toHaveBeenCalledWith(address);
		});
		expect(toast.success).toHaveBeenCalledWith('Address copied');

		fireEvent.keyDown(trigger, { key: 'ArrowDown' });
		fireEvent.click(await screen.findByRole('menuitem', { name: /Disconnect/i }));
		expect(disconnect).toHaveBeenCalled();
	});

	it('shows copy failure toast and unsupported network label', async () => {
		copyTextToClipboard.mockRejectedValueOnce(new Error('fail'));
		renderWithProviders(<WalletStatusChip />, {
			wallet: { address, isConnected: true, chainId: 999 },
		});

		const trigger = screen.getByRole('button', { name: /Open wallet menu/i });
		expect(trigger).toHaveTextContent('Unsupported');

		fireEvent.pointerDown(trigger);
		fireEvent.click(trigger);
		fireEvent.click(await screen.findByText('Copy address'));
		await waitFor(() => {
			expect(toast.error).toHaveBeenCalledWith('Could not copy address');
		});
	});
});
