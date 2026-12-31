import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	useCreatorHolderCount,
	type HolderCountResult,
} from '@/hooks/useCreatorHolderCount';

function createWrapper(queryClient: QueryClient) {
	return function Wrapper({ children }: { children: ReactNode }) {
		return (
			<QueryClientProvider client={queryClient}>
				{children}
			</QueryClientProvider>
		);
	};
}

describe('useCreatorHolderCount', () => {
	let queryClient: QueryClient;
	let fetchHolderCount: ReturnType<
		typeof vi.fn<(id: string) => Promise<number | null>>
	>;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		fetchHolderCount = vi.fn<(id: string) => Promise<number | null>>();
	});

	afterEach(() => {
		queryClient.clear();
	});

	it('returns the holder count after the fetch resolves', async () => {
		fetchHolderCount.mockResolvedValue(128);

		const { result } = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current).toEqual<HolderCountResult>({
			count: 128,
			isLoading: false,
			isError: false,
		});
		expect(fetchHolderCount).toHaveBeenCalledWith('creator-1');
	});

	it('reports loading with a null count while the fetch is pending', () => {
		fetchHolderCount.mockReturnValue(new Promise<number | null>(() => {}));

		const { result } = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);

		expect(result.current.isLoading).toBe(true);
		expect(result.current.isError).toBe(false);
		expect(result.current.count).toBeNull();
	});

	it('reports an error and a null count when the fetch fails', async () => {
		fetchHolderCount.mockRejectedValue(new Error('network down'));

		const { result } = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.count).toBeNull();
		expect(result.current.isLoading).toBe(false);
	});

	it('returns a null count when the fetch resolves with null', async () => {
		fetchHolderCount.mockResolvedValue(null);

		const { result } = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.count).toBeNull();
		expect(result.current.isError).toBe(false);
	});

	it('uses the per-creator query key', async () => {
		fetchHolderCount.mockResolvedValue(5);

		renderHook(() => useCreatorHolderCount('creator-42', fetchHolderCount), {
			wrapper: createWrapper(queryClient),
		});

		await waitFor(() => expect(fetchHolderCount).toHaveBeenCalled());

		expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
		expect(queryClient.getQueryCache().getAll()[0].queryKey).toEqual([
			'creator',
			'creator-42',
			'holderCount',
		]);
	});

	it('serves cached data on remount within the stale time', async () => {
		fetchHolderCount.mockResolvedValue(77);

		const first = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);
		await waitFor(() => expect(first.result.current.count).toBe(77));
		first.unmount();

		const second = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);

		expect(second.result.current.count).toBe(77);
		expect(fetchHolderCount).toHaveBeenCalledTimes(1);
	});

	it('refetches after the query is invalidated', async () => {
		fetchHolderCount.mockResolvedValueOnce(10).mockResolvedValueOnce(25);

		const { result } = renderHook(
			() => useCreatorHolderCount('creator-1', fetchHolderCount),
			{
				wrapper: createWrapper(queryClient),
			}
		);
		await waitFor(() => expect(result.current.count).toBe(10));

		await act(async () => {
			await queryClient.invalidateQueries({
				queryKey: ['creator', 'creator-1', 'holderCount'],
			});
		});

		await waitFor(() => expect(result.current.count).toBe(25));
		expect(fetchHolderCount).toHaveBeenCalledTimes(2);
	});
});
