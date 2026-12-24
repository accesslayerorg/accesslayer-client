import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TradeDialog from '@/components/common/TradeDialog';
import { submitCreatorContractCall } from '@/hooks/useCreatorContractActions';
import { submitContractCall } from '@/hooks/useKeyBuyback';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import { SimulatedActionBlockedError } from '@/utils/demoMode.utils';

/**
 * Production default for stub-backed features (#1559): with demo mode off,
 * simulated actions that move funds are disabled in the UI and refused by the
 * simulated submit paths themselves.
 */
const demo = vi.hoisted(() => ({ mode: false }));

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

afterEach(() => {
	demo.mode = false;
	vi.useRealTimers();
});

function renderTradeDialog(side: 'buy' | 'sell' = 'buy') {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<TradeDialog
				open={true}
				side={side}
				creatorName="Alice"
				availableHoldings={10}
				onOpenChange={vi.fn()}
				onConfirm={vi.fn()}
				initialAmount={1}
			/>
		</QueryClientProvider>
	);
}

describe('simulated submit helpers outside demo mode', () => {
	it('refuse simulated calls that move funds', async () => {
		await expect(
			submitCreatorContractCall('place_bid', { creatorId: 'k1', amount: 5 })
		).rejects.toBeInstanceOf(SimulatedActionBlockedError);
		await expect(
			submitContractCall('buyback_keys', { creatorId: 'k1', quantity: 1 })
		).rejects.toThrow(
			'Key buybacks is not connected to the network yet, so this action is disabled.'
		);
	});

	it('surface the reason through the shared wallet error copy', async () => {
		const error = await submitCreatorContractCall('send_tip', {}).catch(
			(caught: unknown) => caught
		);

		expect(getSignatureErrorMessage(error)).toBe(
			'Tips is not connected to the network yet, so this action is disabled.'
		);
	});

	it('still run simulated calls that do not move funds', async () => {
		vi.useFakeTimers();
		const pending = submitCreatorContractCall('submit_rating', {});
		await vi.runAllTimersAsync();

		await expect(pending).resolves.toEqual({
			success: true,
			hash: expect.any(String),
			explorerUrl: expect.any(String),
		});
	});

	it('run every simulated call in demo mode', async () => {
		demo.mode = true;
		vi.useFakeTimers();
		const pending = submitCreatorContractCall('place_bid', {});
		await vi.runAllTimersAsync();

		await expect(pending).resolves.toEqual({
			success: true,
			hash: expect.any(String),
			explorerUrl: expect.any(String),
		});
	});
});

describe('TradeDialog with simulated trading', () => {
	it('shows the demo data banner and disables confirming outside demo mode', () => {
		renderTradeDialog();

		const banner = screen.getByTestId('demo-data-banner');
		expect(banner).toHaveTextContent('Key trading.');
		expect(banner).toHaveTextContent('Holding caps.');
		expect(banner).toHaveTextContent('Contract pause status.');
		expect(screen.getByTestId('demo-data-banner-actions')).toHaveTextContent(
			'Actions that would move funds are disabled'
		);
		expect(screen.getByTestId('trade-dialog-confirm')).toBeDisabled();
	});

	it('does not list holding caps when selling', () => {
		renderTradeDialog('sell');

		expect(screen.getByTestId('demo-data-banner')).not.toHaveTextContent(
			'Holding caps.'
		);
		expect(screen.getByTestId('trade-dialog-confirm')).toBeDisabled();
	});

	it('keeps the badge but lets simulated trades run in demo mode', () => {
		demo.mode = true;
		renderTradeDialog('sell');

		expect(screen.getByTestId('demo-data-badge')).toBeInTheDocument();
		expect(screen.getByTestId('demo-data-banner-actions')).toHaveTextContent(
			'Demo mode is on'
		);
		expect(screen.getByTestId('trade-dialog-confirm')).toBeEnabled();
	});
});
