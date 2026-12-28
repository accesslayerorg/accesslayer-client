import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import KeySubscriptionTiersSection from '../KeySubscriptionTiersSection';
import type { KeyTierSubscriptionStatus } from '@/types/keyTierSubscription';

const { useSubscriptionMock } = vi.hoisted(() => ({
	useSubscriptionMock: vi.fn(),
}));

vi.mock('@/hooks/useKeyTierSubscription', () => ({
	useKeyTierSubscription: useSubscriptionMock,
}));

const tiers = [
	{ id: 'supporter', label: 'Supporter', feeXlm: 2.5000001, periodDays: 30 },
	{ id: 'patron', label: 'Patron', feeXlm: 10, periodDays: 90 },
];

function renderSection(status: KeyTierSubscriptionStatus | undefined) {
	useSubscriptionMock.mockReturnValue({
		data: status,
		isLoading: false,
		isError: false,
	});

	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<KeySubscriptionTiersSection
				keyId="key-1"
				tiers={tiers}
				walletAddress="wallet-1"
			/>
		</QueryClientProvider>
	);
}

describe('KeySubscriptionTiersSection', () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.clearAllMocks();
	});

	it('shows each configured tier and Subscribe CTA for an unsubscribed wallet', () => {
		renderSection({ active: false, tierId: null, expiresAt: null });

		expect(
			screen.getByTestId('subscription-tier-supporter')
		).toHaveTextContent('2.5000001 XLM');
		expect(screen.getByTestId('subscription-tier-patron')).toHaveTextContent(
			'90 days'
		);
		expect(screen.getAllByRole('button', { name: 'Subscribe' })).toHaveLength(
			2
		);
	});

	it('shows the active expiry and opens the accurate renewal confirmation inside seven days', async () => {
		const expiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
		renderSection({
			active: true,
			tierId: 'supporter',
			expiresAt: expiresAt.toISOString(),
		});

		expect(
			screen.getByTestId('subscription-active-supporter')
		).toHaveTextContent(
			`expires ${expiresAt.toLocaleDateString(undefined, {
				year: 'numeric',
				month: 'short',
				day: 'numeric',
			})}`
		);
		const renewButton = screen.getByRole('button', { name: 'Renew' });
		await userEvent.click(renewButton);

		expect(
			await screen.findByRole('heading', { name: 'Renew subscription' })
		).toBeInTheDocument();
		expect(screen.getByText('2.5000001 XLM')).toBeInTheDocument();
		expect(screen.getByText(/renewal is not automatic/i)).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Confirm renewal unavailable' })
		).toBeDisabled();
	});
});
