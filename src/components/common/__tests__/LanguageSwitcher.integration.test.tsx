import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Header from '@/components/home/Header';
import DiscoveryPage from '@/pages/DiscoveryPage';
import TradeDialog from '@/components/common/TradeDialog';
import i18n, { initI18n, setLanguage } from '@/lib/i18n';

vi.mock('@/components/common/WalletStatusChip', () => ({
	default: () => <span data-testid="wallet-status-chip" />,
}));
vi.mock('@/components/common/NotificationBell', () => ({
	default: () => <span data-testid="notification-bell" />,
}));
vi.mock('@/components/common/GlobalSearch', () => ({
	default: () => <span data-testid="global-search" />,
}));
vi.mock('@/components/common/BatchTradePanel', () => ({
	default: () => null,
}));
vi.mock('@/hooks/useTheme', () => ({
	useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));
vi.mock('@/hooks/useWatchlist', () => ({
	useConnectedWallet: (selector: (state: { walletKey: string }) => unknown) =>
		selector({ walletKey: 'guest' }),
	useWatchlist: (
		selector: (state: {
			getWatchlistCount: () => number;
			getWatchlist: () => unknown[];
		}) => unknown
	) => selector({ getWatchlistCount: () => 2, getWatchlist: () => [] }),
}));
vi.mock('@/hooks/useKeyDiscovery', () => ({
	useKeyDiscovery: () => ({
		trendingKeys: [],
		newListings: [],
		isLoading: false,
		isRefreshing: false,
		error: null,
		refetch: vi.fn(),
	}),
}));
vi.mock('@/utils/pricePreview.utils', () => ({
	fetchPricePreview: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/services/course.service', () => ({
	courseService: {
		getDynamicFeeRate: vi.fn().mockResolvedValue({}),
	},
}));

function renderMarketplace() {
	return render(
		<MemoryRouter>
			<Header />
			<DiscoveryPage />
			<TradeDialog
				open
				side="buy"
				creatorName="Alex Rivers"
				availableHoldings={5}
				keyPriceStroops={1_000_000}
				onOpenChange={vi.fn()}
				onConfirm={vi.fn()}
			/>
		</MemoryRouter>
	);
}

async function switchTo(language: 'en' | 'es' | 'fr') {
	const user = userEvent.setup({ pointerEventsCheck: 0 });
	await user.click(screen.getByTestId('language-switcher-trigger'));
	await user.click(
		await screen.findByTestId(`language-switcher-option-${language}`)
	);
	await waitFor(() => expect(i18n.resolvedLanguage).toBe(language));
}

describe('language switcher integration', () => {
	beforeEach(async () => {
		localStorage.clear();
		await initI18n();
	});

	afterEach(async () => {
		await setLanguage('en');
		localStorage.clear();
	});

	it('updates navigation, discovery and swap panel strings without reloading', async () => {
		renderMarketplace();

		expect(screen.getByText('Marketplace')).toBeInTheDocument();
		expect(screen.getByText('Find active opportunities')).toBeInTheDocument();
		expect(screen.getByText('Buy keys')).toBeInTheDocument();

		await switchTo('es');

		expect(screen.getByText('Mercado')).toBeInTheDocument();
		expect(screen.getByText('Descubrir')).toBeInTheDocument();
		expect(
			screen.getByText('Encuentra oportunidades activas')
		).toBeInTheDocument();
		expect(screen.getByText('Comprar claves')).toBeInTheDocument();
		expect(screen.getByText(/Precio unitario/)).toBeInTheDocument();
		expect(document.documentElement.lang).toBe('es');
		expect(localStorage.getItem('al:lang')).toBe('es');

		await switchTo('fr');

		expect(screen.getByText('Marché')).toBeInTheDocument();
		expect(screen.getByText('Découvrir')).toBeInTheDocument();
		expect(
			screen.getByText('Trouvez des opportunités actives')
		).toBeInTheDocument();
		expect(screen.getByText('Acheter des clés')).toBeInTheDocument();
		expect(screen.getByText(/Prix unitaire/)).toBeInTheDocument();
		expect(document.documentElement.lang).toBe('fr');
		expect(localStorage.getItem('al:lang')).toBe('fr');

		await switchTo('en');

		expect(screen.getByText('Marketplace')).toBeInTheDocument();
		expect(screen.getByText('Find active opportunities')).toBeInTheDocument();
		expect(screen.getByText('Buy keys')).toBeInTheDocument();
		expect(document.documentElement.lang).toBe('en');
	});

	it('restores the saved language on initialization', async () => {
		localStorage.setItem('al:lang', 'es');
		await initI18n();

		renderMarketplace();

		expect(screen.getByText('Mercado')).toBeInTheDocument();
		expect(
			screen.getByText('Encuentra oportunidades activas')
		).toBeInTheDocument();
		expect(screen.getByText('Comprar claves')).toBeInTheDocument();
		expect(screen.getByTestId('language-switcher-trigger')).toHaveTextContent(
			'es'
		);
	});
});
