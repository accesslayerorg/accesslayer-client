import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotificationsPage from '@/pages/NotificationsPage';
import StatusPage from '@/pages/StatusPage';
import { renderWithProviders } from '@/test';
import { statusService } from '@/services/status.service';

vi.mock('@/services/status.service', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/status.service')>();
	return {
		...actual,
		statusService: {
			...actual.statusService,
			getPlatformStatus: vi.fn(),
			subscribeToStatusUpdates: vi.fn(() => () => {}),
		},
	};
});

vi.mock('@/hooks/useNotifications', () => ({
	useNotifications: vi.fn(),
}));

import { useNotifications } from '@/hooks/useNotifications';

const mockUseNotifications = vi.mocked(useNotifications);

describe('data page loading, empty, and error states (#1567)', () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it('keeps the status page heading visible while the feed is loading', () => {
		vi.mocked(statusService.getPlatformStatus).mockReturnValue(
			new Promise(() => {})
		);

		renderWithProviders(<StatusPage />, { route: '/status' });

		expect(
			screen.getByRole('heading', { name: /platform status/i })
		).toBeInTheDocument();
	});

	it('shows the status page error state when the feed fails', async () => {
		vi.mocked(statusService.getPlatformStatus).mockRejectedValue(
			new Error('status unavailable')
		);

		renderWithProviders(<StatusPage />, { route: '/status' });

		expect(
			await screen.findByTestId('status-feed-unavailable')
		).toHaveTextContent(/live status is unavailable/i);
	});

	it('shows the notifications loading state', () => {
		mockUseNotifications.mockReturnValue({
			notifications: [],
			unreadCount: 0,
			isLoading: true,
			isError: false,
			markAsRead: vi.fn(),
			markAllAsRead: vi.fn(),
			loadMore: vi.fn(),
			hasNextPage: false,
			isFetchingNextPage: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useNotifications>);

		renderWithProviders(<NotificationsPage />, { route: '/notifications' });

		expect(
			screen.getByRole('heading', { name: /notifications/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('notifications-page-loading')).toBeInTheDocument();
	});

	it('shows the notifications empty state', () => {
		mockUseNotifications.mockReturnValue({
			notifications: [],
			unreadCount: 0,
			isLoading: false,
			isError: false,
			markAsRead: vi.fn(),
			markAllAsRead: vi.fn(),
			loadMore: vi.fn(),
			hasNextPage: false,
			isFetchingNextPage: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useNotifications>);

		renderWithProviders(<NotificationsPage />, { route: '/notifications' });

		expect(screen.getByTestId('notifications-page-empty')).toHaveTextContent(
			/no notifications yet/i
		);
	});

	it('shows the notifications error state', () => {
		mockUseNotifications.mockReturnValue({
			notifications: [],
			unreadCount: 0,
			isLoading: false,
			isError: true,
			markAsRead: vi.fn(),
			markAllAsRead: vi.fn(),
			loadMore: vi.fn(),
			hasNextPage: false,
			isFetchingNextPage: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useNotifications>);

		renderWithProviders(<NotificationsPage />, { route: '/notifications' });

		expect(screen.getByTestId('notifications-page-error')).toBeInTheDocument();
	});
});
