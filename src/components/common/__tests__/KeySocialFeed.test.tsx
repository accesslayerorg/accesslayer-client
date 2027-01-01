import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import KeySocialFeed from '../KeySocialFeed';

const wagmi = vi.hoisted(() => ({
	useAccount: vi.fn(),
	useConnect: vi.fn(),
}));
vi.mock('wagmi', () => wagmi);

const useKeySocialFeed = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useKeySocialFeed', () => ({
	useKeySocialFeed: (...args: unknown[]) => useKeySocialFeed(...args),
}));

vi.mock('../PostComposer', () => ({
	default: ({ onSubmit }: { onSubmit: (input: { content: string; imageUrl?: string; linkUrl?: string; isGated?: boolean; minHoldingThreshold?: number }) => Promise<void> }) => (
		<button onClick={() => void onSubmit({ content: 'hi' })} type="button">
			Mock Composer
		</button>
	),
}));
vi.mock('../PostCard', () => ({
	default: ({ post }: { post: { id: string } }) => <div data-testid={`post-${post.id}`} />,
}));
vi.mock('../LockedPostCard', () => ({
	default: ({ post }: { post: { id: string } }) => <div data-testid={`locked-${post.id}`} />,
}));

describe('KeySocialFeed', () => {
	beforeEach(() => {
		wagmi.useAccount.mockReturnValue({ address: undefined, isConnected: false });
		wagmi.useConnect.mockReturnValue({ connect: vi.fn(), connectors: [], isPending: false });
		useKeySocialFeed.mockReset();
	});

	it('shows connect prompt when disconnected', () => {
		const connect = vi.fn();
		wagmi.useConnect.mockReturnValue({
			connect,
			connectors: [{ id: 'wallet' }],
			isPending: false,
		});
		useKeySocialFeed.mockReturnValue({
			posts: [],
			hasNextPage: false,
			isFetchingNextPage: false,
			isLoading: false,
			isError: false,
			error: null,
			fetchNextPage: vi.fn(),
			createPost: vi.fn(),
			isCreating: false,
		});

		render(<KeySocialFeed keyId="k1" />);
		fireEvent.click(screen.getByRole('button', { name: 'Connect wallet' }));
		expect(connect).toHaveBeenCalled();
		expect(screen.getByTestId('feed-empty')).toBeInTheDocument();
	});

	it('renders loading, error and posts with gating/load more', async () => {
		wagmi.useAccount.mockReturnValue({ address: 'GABC', isConnected: true });
		const fetchNextPage = vi.fn();
		const createPost = vi.fn().mockResolvedValue(undefined);
		useKeySocialFeed.mockReturnValue({
			posts: [
				{ id: 'p1', isGated: false, minHoldingThreshold: 0 },
				{ id: 'p2', isGated: true, minHoldingThreshold: 5 },
			],
			hasNextPage: true,
			isFetchingNextPage: false,
			isLoading: false,
			isError: false,
			error: null,
			fetchNextPage,
			createPost,
			isCreating: false,
		});

		const { rerender } = render(<KeySocialFeed keyId="k1" userHolding={1} />);
		expect(screen.getByRole('button', { name: 'Mock Composer' })).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'Mock Composer' }));
		expect(createPost).toHaveBeenCalledWith({
			content: 'hi',
			imageUrl: undefined,
			linkUrl: undefined,
			isGated: undefined,
			minHoldingThreshold: undefined,
		});
		expect(screen.getByTestId('post-p1')).toBeInTheDocument();
		expect(screen.getByTestId('locked-p2')).toBeInTheDocument();
		fireEvent.click(screen.getByTestId('feed-load-more'));
		expect(fetchNextPage).toHaveBeenCalled();

		useKeySocialFeed.mockReturnValue({
			posts: [],
			hasNextPage: false,
			isFetchingNextPage: false,
			isLoading: true,
			isError: false,
			error: null,
			fetchNextPage: vi.fn(),
			createPost: vi.fn(),
			isCreating: false,
		});
		rerender(<KeySocialFeed keyId="k1" />);
		expect(screen.getByRole('status')).toHaveTextContent('Loading feed...');

		useKeySocialFeed.mockReturnValue({
			posts: [],
			hasNextPage: false,
			isFetchingNextPage: false,
			isLoading: false,
			isError: true,
			error: new Error('Boom'),
			fetchNextPage: vi.fn(),
			createPost: vi.fn(),
			isCreating: false,
		});
		rerender(<KeySocialFeed keyId="k1" />);
		expect(screen.getByRole('alert')).toHaveTextContent('Boom');
	});
});
