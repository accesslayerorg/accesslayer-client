import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	useMySupportTickets,
	useSubmitSupportTicket,
} from '@/hooks/useSupportTickets';
import {
	supportTicketService,
	type SupportTicket,
} from '@/services/supportTicket.service';

const { showToastSuccess, showToastError } = vi.hoisted(() => ({
	showToastSuccess: vi.fn(),
	showToastError: vi.fn(),
}));

vi.mock('@/services/supportTicket.service', () => ({
	supportTicketService: {
		getMyTickets: vi.fn(),
		submitTicket: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: { success: showToastSuccess, error: showToastError },
}));

const ticket: SupportTicket = {
	id: 'ticket-1',
	keyId: 'key-1',
	keyName: 'Creator One',
	issueType: 'trading_frozen',
	description: 'Trading looks frozen on this key.',
	transactionHash: null,
	status: 'open',
	createdAt: '2026-12-21T18:00:00.000Z',
};

describe('useSupportTickets', () => {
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

	it('loads the tickets the user submitted', async () => {
		vi.mocked(supportTicketService.getMyTickets).mockResolvedValue([ticket]);

		const { result } = renderHook(() => useMySupportTickets(), { wrapper });

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual([ticket]);
	});

	it('returns an empty list when the user has no tickets', async () => {
		vi.mocked(supportTicketService.getMyTickets).mockResolvedValue([]);

		const { result } = renderHook(() => useMySupportTickets(), { wrapper });

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual([]);
	});

	it('surfaces a ticket list failure as an error state', async () => {
		vi.mocked(supportTicketService.getMyTickets).mockRejectedValue(
			new Error('unauthorized')
		);

		const { result } = renderHook(() => useMySupportTickets(), { wrapper });

		await waitFor(() => expect(result.current.isError).toBe(true));
	});

	it('submits a ticket, toasts and refreshes my tickets', async () => {
		vi.mocked(supportTicketService.getMyTickets)
			.mockResolvedValueOnce([])
			.mockResolvedValueOnce([ticket]);
		vi.mocked(supportTicketService.submitTicket).mockResolvedValue(ticket);

		const list = renderHook(() => useMySupportTickets(), { wrapper });
		await waitFor(() => expect(list.result.current.data).toEqual([]));

		const { result } = renderHook(() => useSubmitSupportTicket(), {
			wrapper,
		});
		await act(async () => {
			await result.current.mutateAsync({
				keyId: 'key-1',
				issueType: 'trading_frozen',
				description: 'Trading looks frozen on this key.',
			});
		});

		expect(supportTicketService.submitTicket).toHaveBeenCalledWith({
			keyId: 'key-1',
			issueType: 'trading_frozen',
			description: 'Trading looks frozen on this key.',
		});
		expect(showToastSuccess).toHaveBeenCalledWith('Ticket submitted');
		await waitFor(() => expect(list.result.current.data).toEqual([ticket]));
	});

	it('shows an error toast when submitting a ticket fails', async () => {
		vi.mocked(supportTicketService.submitTicket).mockRejectedValue(
			new Error('server error')
		);

		const { result } = renderHook(() => useSubmitSupportTicket(), {
			wrapper,
		});
		await act(async () => {
			await expect(
				result.current.mutateAsync({
					keyId: 'key-1',
					issueType: 'other',
					description: 'Something else went wrong.',
				})
			).rejects.toThrow('server error');
		});

		expect(showToastError).toHaveBeenCalledWith(
			'Failed to submit ticket. Please try again.'
		);
	});
});
