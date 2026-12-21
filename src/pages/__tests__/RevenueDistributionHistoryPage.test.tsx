import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import RevenueDistributionHistoryPage from '../RevenueDistributionHistoryPage';
import { renderWithProviders } from '@/test';

vi.mock('@/services/stakerRevenue.service', () => ({
	fetchProtocolRevenuePage: vi.fn().mockResolvedValue({
		distributions: [],
		nextCursor: null,
	}),
}));

describe('RevenueDistributionHistoryPage', () => {
	it('shows connect wallet message when no wallet is connected', () => {
		renderWithProviders(<RevenueDistributionHistoryPage />);

		expect(
			screen.getByText(
				'Please connect your wallet to view your revenue distribution history.'
			)
		).toBeInTheDocument();
	});

	it('renders page title and table when wallet is connected', () => {
		renderWithProviders(<RevenueDistributionHistoryPage />, {
			wallet: { address: 'GTESTWALLET', isConnected: true },
		});

		expect(
			screen.getByText('Revenue Distribution History')
		).toBeInTheDocument();
	});

	it('sets document title correctly', () => {
		renderWithProviders(<RevenueDistributionHistoryPage />, {
			wallet: { address: 'GTESTWALLET', isConnected: true },
		});

		expect(document.title).toBe('Revenue Distribution History — AccessLayer');
	});
});
