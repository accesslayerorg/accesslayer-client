import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CreatorProfileHeader from '@/components/common/CreatorProfileHeader';
import TransferRestrictionPanel from '@/components/admin/TransferRestrictionPanel';
import { useCreatorWhitelist } from '@/hooks/useCreatorWhitelist';
import { creatorWhitelistService } from '@/services/creatorWhitelist.service';
import { cacheManager } from '@/utils/cache.utils';
import type { Course } from '@/services/course.service';

const KEY_ID = 'key-transfer-1';
const ADDR_1 = 'GBZXN7PIRZGNMHGA72W2DISDGFICRHDEG644GQNDYAWXCVFD3FYMVWAC';
const ADDR_2 = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

const COURSE = {
	id: KEY_ID,
	title: 'Alex Rivers',
	description: 'A creator key',
	price: 10,
	instructorId: 'GCREATOR',
	category: 'Art',
	level: 'BEGINNER',
	isWhitelistEnabled: true,
	allowlist_enabled: true,
	allowlist_size: 1,
	transfer_lock_seconds: 0,
	whitelist: [{ walletAddress: ADDR_1, addedAt: '2026-09-27T10:00:00.000Z' }],
} as Course;

function TransferRestrictionHarness() {
	const whitelist = useCreatorWhitelist(KEY_ID, COURSE);

	return (
		<>
			<CreatorProfileHeader
				name="Alex Rivers"
				handle="arivers"
				creatorId={KEY_ID}
				transferRestrictions={{
					allowlist_enabled: whitelist.allowlistEnabled,
					allowlist_size: whitelist.allowlistSize,
					transfer_lock_seconds: whitelist.transferLockSeconds,
				}}
			/>
			<TransferRestrictionPanel
				creatorId={KEY_ID}
				allowlist={whitelist.entries}
				allowlistEnabled={whitelist.allowlistEnabled}
				transferLockSeconds={whitelist.transferLockSeconds}
				onAddAddresses={whitelist.addAddresses}
				onRemoveAddress={whitelist.removeAddress}
				onSaveTransferLock={whitelist.updateTransferLockSeconds}
				isSubmitting={
					whitelist.isAdding ||
					whitelist.isRemoving ||
					whitelist.isUpdatingTransferLock
				}
			/>
		</>
	);
}

function renderHarness() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<TransferRestrictionHarness />
		</QueryClientProvider>
	);
}

describe('Transfer restriction metadata flow (#1674)', () => {
	beforeEach(() => {
		cacheManager.invalidateAll();
		creatorWhitelistService.clearLocalStore();
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it('shows the badge with current allowlist metadata and updates the tooltip after saving a new lock', async () => {
		renderHarness();

		expect(
			screen.getByTestId('transfer-restricted-badge')
		).toBeInTheDocument();
		expect(screen.getByText('Allowlist size: 1')).toBeInTheDocument();
		expect(screen.getByText('Transfer lock: 0 seconds')).toBeInTheDocument();

		fireEvent.change(screen.getByTestId('transfer-lock-input'), {
			target: { value: '3600' },
		});
		fireEvent.click(screen.getByTestId('save-transfer-lock-btn'));

		await waitFor(() => {
			expect(
				screen.getByText('Transfer lock: 3600 seconds')
			).toBeInTheDocument();
		});
		expect(screen.getByText('Allowlist size: 1')).toBeInTheDocument();
		expect(screen.getByTestId('transfer-lock-input')).toHaveValue(3600);
	});

	it('updates the badge tooltip allowlist size immediately after a confirmed add', async () => {
		renderHarness();

		await waitFor(() => {
			expect(
				screen.getByTestId(`transfer-allowlist-row-${ADDR_1}`)
			).toBeInTheDocument();
		});

		fireEvent.change(screen.getByTestId('transfer-allowlist-address-input'), {
			target: { value: ADDR_2 },
		});
		fireEvent.click(screen.getByTestId('transfer-allowlist-add-button'));
		fireEvent.click(screen.getByTestId('confirm-add-transfer-wallet-btn'));

		await waitFor(() => {
			expect(
				screen.getByTestId(`transfer-allowlist-row-${ADDR_2}`)
			).toBeInTheDocument();
		});
		expect(screen.getByText('Allowlist size: 2')).toBeInTheDocument();
	});

	it('updates the badge tooltip allowlist size immediately after a confirmed remove', async () => {
		renderHarness();

		await waitFor(() => {
			expect(
				screen.getByTestId(`transfer-allowlist-row-${ADDR_1}`)
			).toBeInTheDocument();
		});

		fireEvent.click(
			screen.getByTestId(`transfer-allowlist-remove-${ADDR_1}`)
		);
		fireEvent.click(screen.getByTestId('confirm-remove-transfer-wallet-btn'));

		await waitFor(() => {
			expect(
				screen.queryByTestId(`transfer-allowlist-row-${ADDR_1}`)
			).not.toBeInTheDocument();
		});
		expect(screen.getByText('Allowlist size: 0')).toBeInTheDocument();
		expect(
			screen.getByTestId('transfer-restricted-badge')
		).toBeInTheDocument();
	});
});
