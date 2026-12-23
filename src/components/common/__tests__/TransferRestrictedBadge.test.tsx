import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import CreatorProfileHeader from '@/components/common/CreatorProfileHeader';
import TransferRestrictedBadge from '@/components/common/TransferRestrictedBadge';

const BASE_HEADER_PROPS = {
	name: 'Alex Rivers',
	handle: 'arivers',
	creatorId: 'creator-1',
};

describe('TransferRestrictedBadge (#1674)', () => {
	it('is hidden when no transfer restriction is active', () => {
		render(<TransferRestrictedBadge />);
		expect(
			screen.queryByTestId('transfer-restricted-badge')
		).not.toBeInTheDocument();
	});

	it('is hidden when the allowlist is disabled and the transfer lock is zero', () => {
		render(
			<TransferRestrictedBadge
				allowlist_enabled={false}
				allowlist_size={4}
				transfer_lock_seconds={0}
			/>
		);
		expect(
			screen.queryByTestId('transfer-restricted-badge')
		).not.toBeInTheDocument();
	});

	it('shows the badge when the allowlist is enabled', () => {
		render(
			<TransferRestrictedBadge
				allowlist_enabled
				allowlist_size={2}
				transfer_lock_seconds={0}
			/>
		);
		expect(screen.getByTestId('transfer-restricted-badge')).toHaveTextContent(
			'Transfer Restricted'
		);
	});

	it('shows the badge when only the transfer lock is active', () => {
		render(
			<TransferRestrictedBadge
				allowlist_enabled={false}
				allowlist_size={0}
				transfer_lock_seconds={3600}
			/>
		);
		expect(
			screen.getByTestId('transfer-restricted-badge')
		).toBeInTheDocument();
	});

	it('renders accurate allowlist size and transfer lock details in the tooltip', () => {
		render(
			<TransferRestrictedBadge
				allowlist_enabled
				allowlist_size={3}
				transfer_lock_seconds={86400}
			/>
		);

		const tooltip = screen.getByTestId('transfer-restricted-tooltip');
		expect(
			within(tooltip).getByText('Allowlist size: 3')
		).toBeInTheDocument();
		expect(
			within(tooltip).getByText('Transfer lock: 86400 seconds')
		).toBeInTheDocument();
	});

	it('shows the badge in the key profile header only when restrictions are active', () => {
		const { rerender } = render(
			<CreatorProfileHeader
				{...BASE_HEADER_PROPS}
				transferRestrictions={{
					allowlist_enabled: false,
					allowlist_size: 0,
					transfer_lock_seconds: 0,
				}}
			/>
		);

		expect(
			screen.queryByTestId('transfer-restricted-badge')
		).not.toBeInTheDocument();

		rerender(
			<CreatorProfileHeader
				{...BASE_HEADER_PROPS}
				transferRestrictions={{
					allowlist_enabled: false,
					allowlist_size: 0,
					transfer_lock_seconds: 600,
				}}
			/>
		);

		expect(
			screen.getByTestId('transfer-restricted-badge')
		).toBeInTheDocument();
	});

	it('updates the header tooltip immediately when the transfer lock changes', () => {
		const { rerender } = render(
			<CreatorProfileHeader
				{...BASE_HEADER_PROPS}
				transferRestrictions={{
					allowlist_enabled: true,
					allowlist_size: 2,
					transfer_lock_seconds: 0,
				}}
			/>
		);

		expect(screen.getByText('Transfer lock: 0 seconds')).toBeInTheDocument();

		rerender(
			<CreatorProfileHeader
				{...BASE_HEADER_PROPS}
				transferRestrictions={{
					allowlist_enabled: true,
					allowlist_size: 2,
					transfer_lock_seconds: 7200,
				}}
			/>
		);

		expect(
			screen.getByText('Transfer lock: 7200 seconds')
		).toBeInTheDocument();
		expect(screen.getByText('Allowlist size: 2')).toBeInTheDocument();
	});
});
