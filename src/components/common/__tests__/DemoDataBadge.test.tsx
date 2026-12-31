import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DemoDataRegistry } from '@/constants/demoData';
import DemoDataBadge from '@/components/common/DemoDataBadge';
import DemoDataBanner from '@/components/common/DemoDataBanner';

const mocks = vi.hoisted(() => ({
	env: { VITE_DEMO_MODE: false, VITE_STELLAR_NETWORK: 'testnet' },
	registry: {} as Record<string, unknown>,
}));

vi.mock('@/utils/env.utils', () => ({ env: mocks.env }));

vi.mock('@/constants/demoData', async importOriginal => {
	const actual = await importOriginal<typeof import('@/constants/demoData')>();
	return { ...actual, DEMO_DATA_REGISTRY: mocks.registry };
});

const TEST_REGISTRY: DemoDataRegistry = {
	'key-trading': {
		label: 'Key trading',
		description: 'Buy and sell orders are simulated.',
		movesFunds: true,
		stubbedIn: ['src/hooks/useWallet.ts'],
	},
	'trending-creators': {
		label: 'Trending creators',
		description: 'The trending list is sample data.',
		movesFunds: false,
		stubbedIn: ['src/components/home/TrendingCreators.tsx'],
	},
};

function setRegistry(next: DemoDataRegistry) {
	for (const key of Object.keys(mocks.registry)) delete mocks.registry[key];
	Object.assign(mocks.registry, next);
}

function setDemoMode(on: boolean, network = 'testnet') {
	mocks.env.VITE_DEMO_MODE = on;
	mocks.env.VITE_STELLAR_NETWORK = network;
}

afterEach(() => {
	setRegistry(TEST_REGISTRY);
	setDemoMode(false);
});

setRegistry(TEST_REGISTRY);

describe('DemoDataBadge', () => {
	it('labels a registered stub-backed feature', () => {
		render(<DemoDataBadge feature="key-trading" />);

		const badge = screen.getByTestId('demo-data-badge');
		expect(badge).toHaveTextContent('Demo data');
		expect(badge).toHaveAttribute('data-demo-features', 'key-trading');
		expect(badge).toHaveAttribute(
			'title',
			'Key trading: Buy and sell orders are simulated.'
		);
	});

	it('describes every listed feature for assistive tech', () => {
		render(<DemoDataBadge feature={['key-trading', 'trending-creators']} />);

		expect(screen.getByTestId('demo-data-badge')).toHaveTextContent(
			'Trending creators: The trending list is sample data.'
		);
	});

	it('shows in production builds, whatever the demo mode', () => {
		setDemoMode(false, 'mainnet');
		render(<DemoDataBadge feature="trending-creators" />);

		expect(screen.getByTestId('demo-data-badge')).toBeInTheDocument();
	});

	it('renders nothing for a feature with no registry entry', () => {
		const { container } = render(
			<DemoDataBadge feature="connected-feature" />
		);

		expect(container).toBeEmptyDOMElement();
	});

	it('disappears once the feature entry is deleted from the registry', () => {
		const { container, rerender } = render(
			<DemoDataBadge feature="key-trading" />
		);
		expect(screen.getByTestId('demo-data-badge')).toBeInTheDocument();

		const { 'key-trading': _connected, ...rest } = TEST_REGISTRY;
		setRegistry(rest);
		rerender(<DemoDataBadge feature="key-trading" />);

		expect(container).toBeEmptyDOMElement();
	});
});

describe('DemoDataBanner', () => {
	it('lists each simulated feature with its badge', () => {
		render(<DemoDataBanner feature={['key-trading', 'trending-creators']} />);

		const banner = screen.getByRole('note', { name: 'Demo data' });
		expect(banner).toContainElement(screen.getByTestId('demo-data-badge'));
		expect(
			screen.getByTestId('demo-data-entry-key-trading')
		).toHaveTextContent('Key trading. Buy and sell orders are simulated.');
		expect(
			screen.getByTestId('demo-data-entry-trending-creators')
		).toHaveTextContent(
			'Trending creators. The trending list is sample data.'
		);
	});

	it('says fund-moving actions are disabled outside demo mode', () => {
		render(<DemoDataBanner feature="key-trading" />);

		expect(screen.getByTestId('demo-data-banner-actions')).toHaveTextContent(
			'Actions that would move funds are disabled until these features are connected.'
		);
	});

	it('says simulated actions stay local in demo mode', () => {
		setDemoMode(true);
		render(<DemoDataBanner feature="key-trading" />);

		expect(screen.getByTestId('demo-data-banner-actions')).toHaveTextContent(
			'Demo mode is on: simulated actions run in this browser only and nothing is sent to the network.'
		);
	});

	it('ignores the demo mode flag on mainnet builds', () => {
		setDemoMode(true, 'mainnet');
		render(<DemoDataBanner feature="key-trading" />);

		expect(screen.getByTestId('demo-data-banner-actions')).toHaveTextContent(
			'Actions that would move funds are disabled'
		);
	});

	it('has no actions line when no listed feature moves funds', () => {
		render(<DemoDataBanner feature="trending-creators" />);

		expect(screen.getByTestId('demo-data-banner')).toBeInTheDocument();
		expect(
			screen.queryByTestId('demo-data-banner-actions')
		).not.toBeInTheDocument();
	});

	it('only lists features that are still in the registry', () => {
		const { 'trending-creators': _connected, ...rest } = TEST_REGISTRY;
		setRegistry(rest);
		render(<DemoDataBanner feature={['key-trading', 'trending-creators']} />);

		expect(
			screen.getByTestId('demo-data-entry-key-trading')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('demo-data-entry-trending-creators')
		).not.toBeInTheDocument();
	});

	it('renders nothing once every listed feature is connected', () => {
		setRegistry({});
		const { container } = render(
			<DemoDataBanner feature={['key-trading', 'trending-creators']} />
		);

		expect(container).toBeEmptyDOMElement();
	});
});
