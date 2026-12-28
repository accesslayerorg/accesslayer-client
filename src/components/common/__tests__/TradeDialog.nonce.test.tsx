import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
	render,
	screen,
	fireEvent,
	waitFor,
	act,
} from '@testing-library/react';
import TradeDialog from '@/components/common/TradeDialog';
import * as nonceServiceModule from '@/services/nonce.service';
import { ApiError } from '@/services/api.service';

vi.mock('@/utils/demoMode.utils', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/utils/demoMode.utils')>();
	return {
		...actual,
		isDemoModeEnabled: () => true,
		getSimulatedActionState: (
			selector: Parameters<typeof actual.getSimulatedActionState>[0],
			options?: Parameters<typeof actual.getSimulatedActionState>[1]
		) =>
			actual.getSimulatedActionState(selector, {
				...options,
				demoMode: true,
			}),
	};
});

describe('TradeDialog nonce-based transaction signing flow', () => {
	const walletAddress = 'GTRADEWALLET1234567890';

	beforeEach(() => {
		vi.restoreAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it.each(['buy', 'sell', 'transfer'] as const)(
		'fetches nonce immediately on open and displays countdown for %s',
		async side => {
			const fetchSpy = vi
				.spyOn(nonceServiceModule, 'fetchWalletNonce')
				.mockResolvedValue({
					nonce: `nonce-${side}-1`,
					ttlSeconds: 300,
					expiresAt: Date.now() + 300_000,
					wallet: walletAddress,
				});

			render(
				<TradeDialog
					open={true}
					side={side}
					creatorName="Alice"
					creatorId="creator-1"
					availableHoldings={5}
					currentSupply={100}
					keyPriceStroops={1_000_000}
					walletAddress={walletAddress}
					onOpenChange={vi.fn()}
					onConfirm={vi.fn()}
				/>
			);

			await waitFor(() => {
				expect(fetchSpy).toHaveBeenCalledWith(walletAddress);
				expect(screen.getByTestId('nonce-countdown')).toHaveTextContent(
					'05:00'
				);
			});
		}
	);

	it('includes nonce in signed payload sent to onConfirm and signer.signMessage', async () => {
		vi.spyOn(nonceServiceModule, 'fetchWalletNonce').mockResolvedValue({
			nonce: 'nonce-signed-777',
			ttlSeconds: 300,
			expiresAt: Date.now() + 300_000,
			wallet: walletAddress,
		});

		const signMessage = vi.fn().mockResolvedValue('wallet-signature-777');
		const onConfirm = vi.fn().mockResolvedValue(undefined);

		render(
			<TradeDialog
				open={true}
				side="buy"
				creatorName="Alice"
				creatorId="creator-2"
				availableHoldings={5}
				keyPriceStroops={1_000_000}
				walletAddress={walletAddress}
				signer={{
					type: 'software',
					sign: vi.fn(),
					getPublicKey: vi.fn(),
					signMessage,
				}}
				onOpenChange={vi.fn()}
				onConfirm={onConfirm}
			/>
		);

		await waitFor(() => {
			expect(screen.getByTestId('nonce-countdown')).toBeInTheDocument();
		});
		await waitFor(
			() => {
				expect(screen.getByTestId('trade-dialog-confirm')).not.toBeDisabled();
			},
			{ timeout: 5000 }
		);

		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));

		await waitFor(
			() => {
				expect(signMessage).toHaveBeenCalledTimes(1);
				expect(onConfirm).toHaveBeenCalledTimes(1);
			},
			{ timeout: 5000 }
		);

		const signedTrade = onConfirm.mock.calls[0]?.[3];
		expect(signedTrade).toMatchObject({
			nonce: 'nonce-signed-777',
			signature: 'wallet-signature-777',
			payload: {
				action: 'buy',
				wallet: walletAddress,
				creatorId: 'creator-2',
				amount: 1,
				nonce: 'nonce-signed-777',
			},
		});
	});

	it('auto-refreshes nonce and shows re-sign prompt on API stale nonce error', async () => {
		const fetchSpy = vi
			.spyOn(nonceServiceModule, 'fetchWalletNonce')
			.mockResolvedValueOnce({
				nonce: 'nonce-old-1',
				ttlSeconds: 300,
				expiresAt: Date.now() + 300_000,
				wallet: walletAddress,
			})
			.mockResolvedValueOnce({
				nonce: 'nonce-new-2',
				ttlSeconds: 300,
				expiresAt: Date.now() + 300_000,
				wallet: walletAddress,
			});

		const onConfirm = vi
			.fn()
			.mockRejectedValueOnce(
				new ApiError('Nonce expired', 400, {
					success: false,
					message: 'Nonce expired',
					code: 'STALE_NONCE',
				})
			)
			.mockResolvedValueOnce(undefined);

		render(
			<TradeDialog
				open={true}
				side="sell"
				creatorName="Alice"
				creatorId="creator-2"
				availableHoldings={5}
				keyPriceStroops={1_000_000}
				walletAddress={walletAddress}
				onOpenChange={vi.fn()}
				onConfirm={onConfirm}
			/>
		);

		await waitFor(() => {
			expect(screen.getByTestId('nonce-countdown')).toBeInTheDocument();
			expect(screen.getByTestId('trade-dialog-confirm')).not.toBeDisabled();
		});

		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));

		await waitFor(() => {
			expect(onConfirm).toHaveBeenCalledTimes(1);
			expect(fetchSpy).toHaveBeenCalledTimes(2);
			expect(screen.getByTestId('nonce-resign-prompt')).toBeInTheDocument();
		});

		// Re-confirm with the refreshed nonce
		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));

		await waitFor(() => {
			expect(onConfirm).toHaveBeenCalledTimes(2);
		});
		expect(onConfirm.mock.calls[1]?.[3]?.nonce).toBe('nonce-new-2');
	});

	it('auto-refreshes with brief loading state when countdown reaches zero', async () => {
		vi.useFakeTimers();
		const now = Date.now();
		let resolveRefresh!: (val: nonceServiceModule.TradeNonceData) => void;

		const fetchSpy = vi
			.spyOn(nonceServiceModule, 'fetchWalletNonce')
			.mockResolvedValueOnce({
				nonce: 'nonce-short-1',
				ttlSeconds: 2,
				expiresAt: now + 2_000,
				wallet: walletAddress,
			})
			.mockImplementationOnce(
				() =>
					new Promise(resolve => {
						resolveRefresh = resolve;
					})
			);

		render(
			<TradeDialog
				open={true}
				side="transfer"
				creatorName="Alice"
				creatorId="creator-1"
				availableHoldings={5}
				keyPriceStroops={1_000_000}
				walletAddress={walletAddress}
				onOpenChange={vi.fn()}
				onConfirm={vi.fn()}
			/>
		);

		await act(async () => {
			await vi.advanceTimersByTimeAsync(10);
		});

		expect(screen.getByTestId('nonce-countdown')).toHaveTextContent('00:02');

		await act(async () => {
			await vi.advanceTimersByTimeAsync(2_000);
		});

		expect(fetchSpy).toHaveBeenCalledTimes(2);
		expect(screen.getByTestId('nonce-loading')).toHaveTextContent(
			'Refreshing signing nonce…'
		);

		await act(async () => {
			resolveRefresh({
				nonce: 'nonce-refreshed-2',
				ttlSeconds: 300,
				expiresAt: Date.now() + 300_000,
				wallet: walletAddress,
			});
			await vi.advanceTimersByTimeAsync(10);
		});

		expect(screen.getByTestId('nonce-countdown')).toHaveTextContent('05:00');
	});
});
