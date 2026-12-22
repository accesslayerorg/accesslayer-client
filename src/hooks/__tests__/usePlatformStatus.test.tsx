import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePlatformStatus, normalizePlatformStatus, STATUS_REFETCH_INTERVAL_MS } from '@/hooks/usePlatformStatus';
import { statusService, type PlatformStatus } from '@/services/status.service';

vi.mock('@/services/status.service', () => ({
	statusService: {
		getPlatformStatus: vi.fn(),
	},
}));

const mockGetPlatformStatus = vi.mocked(statusService.getPlatformStatus);

describe('usePlatformStatus', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockGetPlatformStatus.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const mockPlatformStatus: PlatformStatus = {
		overall: 'operational',
		components: [
			{ id: 'api', name: 'API', status: 'operational' },
			{ id: 'indexer', name: 'Indexer', status: 'operational' },
		],
	};

	describe('usePlatformStatus hook', () => {
		it('fetches platform status successfully', async () => {
			mockGetPlatformStatus.mockResolvedValue(mockPlatformStatus);

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(result.current.status?.overall).toBe('operational');
			expect(result.current.isOperational).toBe(true);
			expect(result.current.isDegraded).toBe(false);
			expect(result.current.isPartialOutage).toBe(false);
			expect(result.current.isUnderMaintenance).toBe(false);
		});

		it('returns degraded status correctly', async () => {
			mockGetPlatformStatus.mockResolvedValue({
				...mockPlatformStatus,
				overall: 'degraded',
			});

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(result.current.isDegraded).toBe(true);
			expect(result.current.isOperational).toBe(false);
		});

		it('returns partial outage status correctly', async () => {
			mockGetPlatformStatus.mockResolvedValue({
				...mockPlatformStatus,
				overall: 'partial_outage',
			});

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(result.current.isPartialOutage).toBe(true);
			expect(result.current.isOperational).toBe(false);
		});

		it('returns maintenance status correctly', async () => {
			mockGetPlatformStatus.mockResolvedValue({
				...mockPlatformStatus,
				overall: 'maintenance',
				maintenance: {
					isActive: true,
					message: 'Scheduled maintenance',
					expectedEndTime: '2024-12-21T12:00:00Z',
				},
			});

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(result.current.isUnderMaintenance).toBe(true);
			expect(result.current.isTradingDisabled).toBe(true);
			expect(result.current.status?.maintenance?.isActive).toBe(true);
		});

		it('includes indexer lag information', async () => {
			mockGetPlatformStatus.mockResolvedValue({
				...mockPlatformStatus,
				indexerLag: {
					isLagging: true,
					lagSeconds: 30,
					lagBlocks: 10,
				},
			});

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(result.current.status?.indexerLag?.isLagging).toBe(true);
			expect(result.current.status?.indexerLag?.lagSeconds).toBe(30);
		});

		it('retains last known good status on fetch error', async () => {
			const initialStatus = { ...mockPlatformStatus };
			mockGetPlatformStatus.mockResolvedValueOnce(initialStatus);

			const { result, rerender } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));
			expect(result.current.status?.overall).toBe('operational');

			mockGetPlatformStatus.mockRejectedValueOnce(new Error('Network error'));
			void queryClient.invalidateQueries({ queryKey: ['status', 'platform'] });

			rerender();

			await waitFor(() => expect(result.current.isError).toBe(true));

			// Last known good status is retained
			expect(result.current.status?.overall).toBe('operational');
		});

		it('handles fetch errors without flashing false outage', async () => {
			mockGetPlatformStatus.mockRejectedValue(new Error('Network error'));

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isError).toBe(true));

			expect(result.current.isError).toBe(true);
			expect(result.current.error).toBeDefined();
			// Before first success, status is undefined
			expect(result.current.status).toBeUndefined();
		});

		it('configures correct stale time and refetch interval', async () => {
			mockGetPlatformStatus.mockResolvedValue(mockPlatformStatus);

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			const query = queryClient
				.getQueryCache()
				.find({ queryKey: ['status', 'platform'] });
			expect(query?.options.refetchInterval).toBe(STATUS_REFETCH_INTERVAL_MS);
		});

		it('provides refetch function', async () => {
			mockGetPlatformStatus.mockResolvedValue(mockPlatformStatus);

			const { result } = renderHook(() => usePlatformStatus(), { wrapper });

			await waitFor(() => expect(result.current.isLoading).toBe(false));

			expect(typeof result.current.refetch).toBe('function');
			await result.current.refetch();
			expect(mockGetPlatformStatus).toHaveBeenCalledTimes(2);
		});
	});

	describe('normalizePlatformStatus', () => {
		it('normalizes well-formed payload', () => {
			const raw = {
				overall: 'operational',
				components: [
					{ id: 'api', name: 'API', status: 'operational' },
					{ id: 'indexer', name: 'Indexer', status: 'degraded' },
				],
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.overall).toBe('operational');
			expect(normalized.components).toHaveLength(2);
			expect(normalized.components[1].status).toBe('degraded');
		});

		it('derives overall state from components when not explicit', () => {
			const raw = {
				components: [
					{ id: 'api', name: 'API', status: 'operational' },
					{ id: 'indexer', name: 'Indexer', status: 'degraded' },
				],
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.overall).toBe('degraded');
		});

		it('overrides component-derived state with explicit maintenance', () => {
			const raw = {
				components: [
					{ id: 'api', name: 'API', status: 'operational' },
				],
				maintenance: { isActive: true },
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.overall).toBe('maintenance');
		});

		it('handles malformed payload defaults to operational', () => {
			const malformed = {
				overall: 'unknown_state',
				components: [{ status: 'invalid' }],
			};

			const normalized = normalizePlatformStatus(malformed);

			expect(normalized.overall).toBe('operational');
		});

		it('handles empty payload defaults to operational', () => {
			const normalized = normalizePlatformStatus({});

			expect(normalized.overall).toBe('operational');
			expect(normalized.components).toHaveLength(0);
		});

		it('handles null/undefined payload defaults to operational', () => {
			const normalized1 = normalizePlatformStatus(null);
			const normalized2 = normalizePlatformStatus(undefined);

			expect(normalized1.overall).toBe('operational');
			expect(normalized2.overall).toBe('operational');
		});

		it('normalizes alternative field names (services, state, indicator)', () => {
			const raw = {
				services: [
					{ id: 'api', name: 'API', state: 'operational' },
				],
				status: 'degraded',
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.overall).toBe('degraded');
			expect(normalized.components).toHaveLength(1);
		});

		it('normalizes alternative maintenance field names', () => {
			const raw = {
				overall: 'operational',
				maintenanceWindow: {
					isActive: true,
					message: 'Maintenance',
				},
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.maintenance?.isActive).toBe(true);
		});

		it('normalizes indexer lag information', () => {
			const raw = {
				overall: 'operational',
				indexer_lag: {
					isLagging: true,
					lag_seconds: 45,
					lagBlocks: 15,
				},
			};

			const normalized = normalizePlatformStatus(raw);

			expect(normalized.indexerLag?.isLagging).toBe(true);
			expect(normalized.indexerLag?.lagSeconds).toBe(45);
			expect(normalized.indexerLag?.lagBlocks).toBe(15);
		});
	});
});
