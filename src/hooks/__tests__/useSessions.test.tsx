import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessions } from '@/hooks/useSessions';
import { sessionService, type Session } from '@/services/session.service';

const { showToastSuccess, showToastError } = vi.hoisted(() => ({
	showToastSuccess: vi.fn(),
	showToastError: vi.fn(),
}));

vi.mock('@/services/session.service', () => ({
	sessionService: {
		getSessions: vi.fn(),
		revokeSession: vi.fn(),
		revokeAllOtherSessions: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: { success: showToastSuccess, error: showToastError },
}));

const currentSession: Session = {
	id: 'session-1',
	device: 'MacBook Pro',
	browser: 'Chrome 121',
	ipAddress: '192.0.2.10',
	lastActiveAt: '2026-12-21T20:00:00.000Z',
	createdAt: '2026-12-20T10:00:00.000Z',
	isCurrent: true,
};

const otherSession: Session = {
	...currentSession,
	id: 'session-2',
	device: 'Pixel 8',
	browser: 'Chrome Mobile',
	isCurrent: false,
};

describe('useSessions', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		vi.clearAllMocks();
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
	});

	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('loads the active sessions for the user', async () => {
		const fetchSessions = vi.fn(() =>
			Promise.resolve({ sessions: [currentSession, otherSession] })
		);

		const { result } = renderHook(
			() => useSessions('user-1', fetchSessions),
			{
				wrapper,
			}
		);
		expect(result.current.sessions).toEqual([]);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(fetchSessions).toHaveBeenCalledWith('user-1');
		expect(result.current.sessions).toEqual([currentSession, otherSession]);
		expect(result.current.isError).toBe(false);
	});

	it('does not fetch without a user id', async () => {
		const fetchSessions = vi.fn(() => Promise.resolve({ sessions: [] }));

		const { result } = renderHook(() => useSessions('', fetchSessions), {
			wrapper,
		});

		await act(async () => {});
		expect(fetchSessions).not.toHaveBeenCalled();
		expect(result.current.sessions).toEqual([]);
	});

	it('reports an error state when loading sessions fails', async () => {
		const fetchSessions = vi.fn(() => Promise.reject(new Error('down')));

		const { result } = renderHook(
			() => useSessions('user-1', fetchSessions),
			{
				wrapper,
			}
		);

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.sessions).toEqual([]);
	});

	it('revokes one session, toasts and refreshes the list', async () => {
		const fetchSessions = vi.fn(() =>
			Promise.resolve({ sessions: [currentSession, otherSession] })
		);
		vi.mocked(sessionService.revokeSession).mockResolvedValue(undefined);

		const { result } = renderHook(
			() => useSessions('user-1', fetchSessions),
			{
				wrapper,
			}
		);
		await waitFor(() => expect(result.current.sessions).toHaveLength(2));

		act(() => result.current.revokeSession('session-2'));

		await waitFor(() =>
			expect(showToastSuccess).toHaveBeenCalledWith('Session revoked')
		);
		expect(sessionService.revokeSession).toHaveBeenCalledWith('session-2');
		await waitFor(() => expect(fetchSessions).toHaveBeenCalledTimes(2));
	});

	it('shows an error toast when revoking a session fails', async () => {
		const fetchSessions = vi.fn(() =>
			Promise.resolve({ sessions: [currentSession] })
		);
		vi.mocked(sessionService.revokeSession).mockRejectedValue(
			new Error('nope')
		);

		const { result } = renderHook(
			() => useSessions('user-1', fetchSessions),
			{
				wrapper,
			}
		);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => result.current.revokeSession('session-2'));

		await waitFor(() =>
			expect(showToastError).toHaveBeenCalledWith(
				'Could not revoke that session. Try again.'
			)
		);
	});

	it('revokes every other session and reports failure plainly', async () => {
		const fetchSessions = vi.fn(() =>
			Promise.resolve({ sessions: [currentSession, otherSession] })
		);
		vi.mocked(sessionService.revokeAllOtherSessions)
			.mockResolvedValueOnce(undefined)
			.mockRejectedValueOnce(new Error('nope'));

		const { result } = renderHook(
			() => useSessions('user-1', fetchSessions),
			{
				wrapper,
			}
		);
		await waitFor(() => expect(result.current.sessions).toHaveLength(2));

		act(() => result.current.revokeAllOtherSessions());
		await waitFor(() =>
			expect(showToastSuccess).toHaveBeenCalledWith(
				'All other sessions revoked'
			)
		);

		act(() => result.current.revokeAllOtherSessions());
		await waitFor(() =>
			expect(showToastError).toHaveBeenCalledWith(
				'Could not revoke other sessions. Try again.'
			)
		);
	});
});
