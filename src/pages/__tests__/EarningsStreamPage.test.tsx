import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import EarningsStreamPage from '../EarningsStreamPage';
import { creatorStreamContractService } from '@/services/creatorStreamContract.service';
import { buildStellarExpertTxUrl } from '@/constants/stellar';
import {
	apiStreamFixture,
	withdrawalTxHash,
} from '@/test/fixtures/creatorStreams';

vi.mock('@/hooks/useWallet', () => ({
	useWallet: () => ({
		address: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
		loading: false,
	}),
}));

function renderWithProviders(ui: React.ReactElement) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter>{ui}</MemoryRouter>
		</QueryClientProvider>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('EarningsStreamPage', () => {
	it('renders only stream records returned by the service', async () => {
		const getStreams = vi
			.spyOn(creatorStreamContractService, 'getStreams')
			.mockResolvedValue([apiStreamFixture]);

		renderWithProviders(<EarningsStreamPage />);

		await waitFor(() => {
			expect(screen.getByText('Live Creator Stream')).toBeInTheDocument();
		});

		expect(screen.getByText('Key: LIVE')).toBeInTheDocument();
		expect(screen.getByText('1,200 XLM')).toBeInTheDocument();
		expect(screen.getByText('200 XLM')).toBeInTheDocument();
		expect(
			screen.queryByText('Alice Keyholder Stream')
		).not.toBeInTheDocument();
		expect(getStreams).toHaveBeenCalledWith(apiStreamFixture.creatorAddress);
	});

	it('links withdrawal history to an explorer URL built from the receipt hash', async () => {
		vi.spyOn(creatorStreamContractService, 'getStreams').mockResolvedValue([
			apiStreamFixture,
		]);

		renderWithProviders(<EarningsStreamPage />);

		const txLink = await screen.findByTestId('tx-link-withdrawal-live-1');
		expect(txLink).toHaveAttribute(
			'href',
			buildStellarExpertTxUrl(withdrawalTxHash)
		);
	});

	it('shows the empty state only when the successful response has no streams', async () => {
		vi.spyOn(creatorStreamContractService, 'getStreams').mockResolvedValue(
			[]
		);

		renderWithProviders(<EarningsStreamPage />);

		await waitFor(() => {
			expect(
				screen.getByTestId('no-streams-explanation')
			).toBeInTheDocument();
		});

		expect(screen.getByText('No Earnings Streams Found')).toBeInTheDocument();
		expect(
			screen.getByText(
				/You do not have any active earnings streams at this time/i
			)
		).toBeInTheDocument();
	});

	it('shows an error state instead of the empty state when loading fails', async () => {
		vi.spyOn(creatorStreamContractService, 'getStreams').mockRejectedValue(
			new Error('Indexer unavailable')
		);

		renderWithProviders(<EarningsStreamPage />);

		await waitFor(() => {
			expect(screen.getByTestId('streams-error-state')).toBeInTheDocument();
		});
		expect(screen.getByText('Indexer unavailable')).toBeInTheDocument();
		expect(
			screen.queryByTestId('no-streams-explanation')
		).not.toBeInTheDocument();
	});
});
