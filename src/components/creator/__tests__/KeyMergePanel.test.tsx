import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import KeyMergePanel from '@/components/creator/KeyMergePanel';
import { creatorKeyService } from '@/services/creatorKey.service';
import { keyMergeService } from '@/services/keyMerge.service';
import type { InitiateKeyMergeResult } from '@/types/keyMerge';

vi.mock('@/services/creatorKey.service', () => ({
	creatorKeyService: {
		getDeployedKeys: vi.fn(),
	},
}));

vi.mock('@/services/keyMerge.service', async importOriginal => {
	const original =
		await importOriginal<typeof import('@/services/keyMerge.service')>();
	return {
		...original,
		keyMergeService: {
			getConfig: vi.fn(),
			getMergeForKey: vi.fn(),
			initiateMerge: vi.fn(),
			rememberMerge: vi.fn(),
			reset: vi.fn(),
		},
	};
});

vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: undefined,
		isConnected: false,
		loading: false,
		activeSigner: undefined,
	}),
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: vi.fn(),
	},
}));

const mockGetDeployedKeys = vi.mocked(creatorKeyService.getDeployedKeys);
const mockGetConfig = vi.mocked(keyMergeService.getConfig);
const mockGetMergeForKey = vi.mocked(keyMergeService.getMergeForKey);
const mockInitiateMerge = vi.mocked(keyMergeService.initiateMerge);

const WALLET = '0xAAA';

function makeResult(
	input: Parameters<typeof keyMergeService.initiateMerge>[0]
): InitiateKeyMergeResult {
	return {
		success: true,
		txHash: 'tx-merge',
		merge: {
			id: 'merge-1',
			keyAId: input.keyAId,
			keyBId: input.keyBId,
			mergedKeyId: input.keyBId,
			mergeRatioABps: input.mergeRatioABps,
			status: input.signature ? 'pending_multisig' : 'migrating',
			migrationWindowEndsAt: new Date(
				Date.now() + 24 * 60 * 60 * 1000
			).toISOString(),
			holdersTotalA: 0,
			holdersMigratedA: 0,
			holdersTotalB: 0,
			holdersMigratedB: 0,
			transactionHash: 'tx-merge',
		},
	};
}

function renderPanel(onSign?: (payload: string) => Promise<string>) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={client}>
			<MemoryRouter>
				<KeyMergePanel
					keyId="key-a"
					currentKeyName="Alpha"
					currentKeySupply={100}
					currentKeyHolderCount={10}
					walletAddress={WALLET}
					knownKeys={[
						{ id: 'key-b', title: 'Beta', creatorShareSupply: 50, holderCount: 30 },
					]}
					onSign={onSign}
				/>
			</MemoryRouter>
		</QueryClientProvider>
	);
}

async function completeConfigureStep() {
	const select = await screen.findByTestId('merge-second-key-select');
	await waitFor(() =>
		expect(screen.getByRole('option', { name: /Beta/ })).toBeInTheDocument()
	);
	await userEvent.selectOptions(select, 'key-b');

	const ratioInput = screen.getByTestId('merge-ratio-input');
	await userEvent.clear(ratioInput);
	await userEvent.type(ratioInput, '5000');

	expect(screen.getByTestId('merge-estimated-supply')).toHaveTextContent('100');
	expect(screen.getByTestId('merge-ratio-breakdown')).toHaveTextContent(
		'50'
	);

	await userEvent.click(screen.getByTestId('merge-continue-button'));
	expect(await screen.findByTestId('merge-confirmation-step')).toBeInTheDocument();
}

describe('KeyMergePanel (#1648)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockGetDeployedKeys.mockResolvedValue([
			{
				id: 'key-a',
				creatorAddress: WALLET,
				contractAddress: 'contract-a',
				metadata: { name: 'Alpha', symbol: 'ALP', description: '', imageUri: '' },
				config: { spreadBps: 500, cooldownSeconds: 300, holdingCap: 50 },
				analytics: {
					holderCount: 10,
					volumeXlm: 0,
					volumeUsd: 0,
					tradeCount: 0,
					currentPriceXlm: 1,
					currentPriceUsd: 0,
				},
				deployedAt: 0,
			},
			{
				id: 'key-b',
				creatorAddress: WALLET,
				contractAddress: 'contract-b',
				metadata: { name: 'Beta', symbol: 'BET', description: '', imageUri: '' },
				config: { spreadBps: 500, cooldownSeconds: 300, holdingCap: 50 },
				analytics: {
					holderCount: 30,
					volumeXlm: 0,
					volumeUsd: 0,
					tradeCount: 0,
					currentPriceXlm: 1,
					currentPriceUsd: 0,
				},
				deployedAt: 0,
			},
			{
				id: 'key-c',
				creatorAddress: '0xBBB',
				contractAddress: 'contract-c',
				metadata: { name: 'Other', symbol: 'OTH', description: '', imageUri: '' },
				config: { spreadBps: 500, cooldownSeconds: 300, holdingCap: 50 },
				analytics: {
					holderCount: 2,
					volumeXlm: 0,
					volumeUsd: 0,
					tradeCount: 0,
					currentPriceXlm: 1,
					currentPriceUsd: 0,
				},
				deployedAt: 0,
			},
		]);
		mockGetConfig.mockResolvedValue({
			requiresMultiSig: false,
			requiredSignatures: 0,
			totalSigners: 0,
			migrationWindowHours: 72,
		});
		mockGetMergeForKey.mockResolvedValue(null);
		mockInitiateMerge.mockImplementation(async input => makeResult(input));
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	it('limits the second key selector to keys owned by the connected wallet', async () => {
		renderPanel();

		await waitFor(() =>
			expect(screen.getByRole('option', { name: /Beta/ })).toBeInTheDocument()
		);
		expect(screen.queryByRole('option', { name: /Alpha/ })).not.toBeInTheDocument();
		expect(screen.queryByRole('option', { name: /Other/ })).not.toBeInTheDocument();
	});

	it('previews merged supply, confirms, calls the contract and shows the tracker', async () => {
		renderPanel();
		await completeConfigureStep();

		expect(
			screen.getByTestId('merge-confirm-estimated-supply')
		).toHaveTextContent('100');

		await userEvent.click(screen.getByTestId('merge-confirm-button'));

		await waitFor(() =>
			expect(mockInitiateMerge).toHaveBeenCalledWith(
				expect.objectContaining({
					keyAId: 'key-a',
					keyBId: 'key-b',
					mergeRatioABps: 5000,
				})
			)
		);
		expect(await screen.findByTestId('migration-window-tracker')).toBeInTheDocument();
		expect(screen.getByTestId('migration-migrated-percent')).toHaveTextContent('0%');
	});

	it('requires multi-sig signing before submitting when admin config requires it', async () => {
		mockGetConfig.mockResolvedValue({
			requiresMultiSig: true,
			requiredSignatures: 2,
			totalSigners: 3,
			migrationWindowHours: 48,
		});
		const onSign = vi.fn(async () => 'signature-xyz');
		renderPanel(onSign);
		await completeConfigureStep();

		expect(await screen.findByTestId('merge-multisig-notice')).toHaveTextContent(
			/2 of 3/i
		);
		expect(screen.getByTestId('merge-confirm-button')).toHaveTextContent(
			/Sign & initiate merge/i
		);

		await userEvent.click(screen.getByTestId('merge-confirm-button'));

		await waitFor(() => expect(onSign).toHaveBeenCalledTimes(1));
		const signedPayload = onSign.mock.calls[0][0] as unknown as string;
		expect(JSON.parse(signedPayload)).toMatchObject({
			key_a_id: 'key-a',
			key_b_id: 'key-b',
			merge_ratio_a_bps: 5000,
		});
		await waitFor(() =>
			expect(mockInitiateMerge).toHaveBeenCalledWith(
				expect.objectContaining({
					keyAId: 'key-a',
					keyBId: 'key-b',
					mergeRatioABps: 5000,
					signature: 'signature-xyz',
					signer: WALLET,
				})
			)
		);
		expect(await screen.findByTestId('migration-window-tracker')).toBeInTheDocument();
	});
});
