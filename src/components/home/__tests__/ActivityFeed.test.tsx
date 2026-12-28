import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ActivityFeed from '../ActivityFeed';
import { useRecentActivity } from '@/hooks/useRecentActivity';

vi.mock('@/hooks/useRecentActivity', () => ({
	useRecentActivity: vi.fn(),
}));

const mockUseRecentActivity = vi.mocked(useRecentActivity);

function renderFeed() {
	return render(
		<MemoryRouter>
			<ActivityFeed />
		</MemoryRouter>
	);
}

describe('ActivityFeed', () => {
	beforeEach(() => {
		mockUseRecentActivity.mockReset();
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			}
		);
	});

	it('renders realistic recent trades as accessible activity links', () => {
		mockUseRecentActivity.mockReturnValue({
			trades: [
				{
					id: 'trade-1',
					walletAddress: 'GAAATESTWALLET000000000000000000000',
					type: 'buy',
					creatorName: 'Ada Creator',
					creatorId: 'ada',
					quantity: 3,
					timestamp: Date.now(),
				},
			],
			isLoading: false,
			isError: false,
			error: null,
			refetch: vi.fn(),
		});

		renderFeed();

		expect(screen.getByRole('heading', { name: /recent marketplace/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Ada Creator' })).toHaveAttribute(
			'href',
			'/creator/ada'
		);
		expect(screen.getByText('Bought')).toBeInTheDocument();
		expect(screen.getByText('3')).toBeInTheDocument();
	});

	it('shows an accessible loading state', () => {
		mockUseRecentActivity.mockReturnValue({
			trades: [],
			isLoading: true,
			isError: false,
			error: null,
			refetch: vi.fn(),
		});

		renderFeed();

		expect(screen.getByRole('status', { name: 'Loading recent activity' })).toBeInTheDocument();
	});

	it('renders no activity section when the result is empty', () => {
		mockUseRecentActivity.mockReturnValue({
			trades: [],
			isLoading: false,
			isError: false,
			error: null,
			refetch: vi.fn(),
		});

		const { container } = renderFeed();

		expect(container).toBeEmptyDOMElement();
	});

	it('shows an error state and allows retry', async () => {
		const refetch = vi.fn();
		mockUseRecentActivity.mockReturnValue({
			trades: [],
			isLoading: false,
			isError: true,
			error: new Error('Activity unavailable'),
			refetch,
		});

		renderFeed();

		expect(screen.getByRole('alert')).toHaveTextContent(
			"Couldn't load recent activity."
		);
		await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
		expect(refetch).toHaveBeenCalledOnce();
	});
});
