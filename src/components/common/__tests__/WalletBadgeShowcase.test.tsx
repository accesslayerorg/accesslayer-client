import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WalletBadgeShowcase from '../WalletBadgeShowcase';

const useWalletBadges = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useWallet', () => ({
	useWalletBadges: (...args: unknown[]) => useWalletBadges(...args),
}));

vi.mock('@/components/common/SocialShareButton', () => ({
	default: ({ title }: { title: string }) => <button type="button">{title}</button>,
}));

vi.mock('@/components/ui/tooltip', () => ({
	Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('WalletBadgeShowcase', () => {
	beforeEach(() => {
		useWalletBadges.mockReset();
	});

	it('renders loading state', () => {
		useWalletBadges.mockReturnValue({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() });
		render(<WalletBadgeShowcase wallet="GABC" />);
		expect(screen.getByTestId('wallet-badge-showcase')).toBeInTheDocument();
		expect(screen.queryByTestId('wallet-badge-empty-state')).not.toBeInTheDocument();
		expect(screen.getByText('Badges')).toBeInTheDocument();
	});

	it('renders error state and retries', () => {
		const refetch = vi.fn();
		useWalletBadges.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch });
		render(<WalletBadgeShowcase wallet="GABC" />);
		fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		expect(refetch).toHaveBeenCalled();
	});

	it('renders empty, earned, and locked badges', () => {
		useWalletBadges.mockReturnValue({
			data: [{ type: 'first-key', earnedAt: '2026-01-02T00:00:00Z' }],
			isLoading: false,
			isError: false,
			refetch: vi.fn(),
		});

		render(<WalletBadgeShowcase wallet="GABC" />);

		expect(screen.getByTestId('wallet-badge-earned-first-key')).toHaveTextContent('First Key');
		expect(screen.getByTestId('wallet-badge-earned-first-key')).toHaveTextContent('Jan 2, 2026');
		expect(screen.getByRole('button', { name: /Share "First Key" badge/i })).toBeInTheDocument();

		expect(screen.getByTestId('wallet-badge-locked-whale')).toHaveTextContent('Whale');
		expect(screen.getByTestId('wallet-badge-locked-whale')).toHaveTextContent('Locked');
	});

	it('renders empty state when no earned badges', () => {
		useWalletBadges.mockReturnValue({
			data: [],
			isLoading: false,
			isError: false,
			refetch: vi.fn(),
		});
		render(<WalletBadgeShowcase wallet="GABC" />);
		expect(screen.getByTestId('wallet-badge-empty-state')).toBeInTheDocument();
	});
});
