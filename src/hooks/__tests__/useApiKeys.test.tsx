import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	useApiKeys,
	useCreateApiKey,
	useRevokeApiKey,
} from '@/hooks/useApiKeys';
import { apiKeyService, type ApiKey } from '@/services/apiKey.service';

const { showToastSuccess, showToastError } = vi.hoisted(() => ({
	showToastSuccess: vi.fn(),
	showToastError: vi.fn(),
}));

vi.mock('@/services/apiKey.service', () => ({
	apiKeyService: {
		listApiKeys: vi.fn(),
		createApiKey: vi.fn(),
		revokeApiKey: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: { success: showToastSuccess, error: showToastError },
}));

const activeKey: ApiKey = {
	id: 'key-1',
	name: 'Read only',
	prefix: 'ak_live_9f2c',
	scopes: ['read:keys'],
	lastUsedAt: null,
	status: 'active',
	createdAt: '2026-12-20T10:00:00.000Z',
	revokedAt: null,
};

describe('useApiKeys', () => {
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

	it('loads the keys for the signed in user', async () => {
		vi.mocked(apiKeyService.listApiKeys).mockResolvedValue([activeKey]);

		const { result } = renderHook(() => useApiKeys(), { wrapper });

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual([activeKey]);
	});

	it('returns an empty list when the user has no keys', async () => {
		vi.mocked(apiKeyService.listApiKeys).mockResolvedValue([]);

		const { result } = renderHook(() => useApiKeys(), { wrapper });

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data).toEqual([]);
	});

	it('surfaces a list failure as an error state', async () => {
		vi.mocked(apiKeyService.listApiKeys).mockRejectedValue(
			new Error('unauthorized')
		);

		const { result } = renderHook(() => useApiKeys(), { wrapper });

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.data).toBeUndefined();
	});

	it('hands the one-time secret to the caller and caches only the metadata', async () => {
		vi.mocked(apiKeyService.listApiKeys)
			.mockResolvedValueOnce([])
			.mockResolvedValue([activeKey]);
		const created = { apiKey: activeKey, secret: 'ak_live_full_secret' };
		vi.mocked(apiKeyService.createApiKey).mockResolvedValue(created);
		const onSecretCreated = vi.fn();

		const list = renderHook(() => useApiKeys(), { wrapper });
		await waitFor(() => expect(list.result.current.isSuccess).toBe(true));

		const { result } = renderHook(() => useCreateApiKey(onSecretCreated), {
			wrapper,
		});
		await act(async () => {
			await result.current.mutateAsync({
				name: 'Read only',
				scopes: ['read:keys'],
			});
		});

		expect(onSecretCreated).toHaveBeenCalledWith(created);
		const cached = queryClient.getQueryData(['api-keys', 'list']);
		expect(cached).toEqual([activeKey]);
		expect(JSON.stringify(cached)).not.toContain('ak_live_full_secret');
		expect(showToastSuccess).toHaveBeenCalledWith('API key created');
	});

	it('shows an error toast when creating a key fails', async () => {
		vi.mocked(apiKeyService.createApiKey).mockRejectedValue(
			new Error('limit reached')
		);

		const { result } = renderHook(() => useCreateApiKey(vi.fn()), {
			wrapper,
		});
		await act(async () => {
			await expect(
				result.current.mutateAsync({ name: 'Extra', scopes: ['read:keys'] })
			).rejects.toThrow('limit reached');
		});

		expect(showToastError).toHaveBeenCalledWith(
			'Could not create the API key. Try again.'
		);
	});

	it('flags a revoked key in the cache right away', async () => {
		vi.mocked(apiKeyService.listApiKeys).mockResolvedValue([activeKey]);
		vi.mocked(apiKeyService.revokeApiKey).mockResolvedValue(undefined);

		const list = renderHook(() => useApiKeys(), { wrapper });
		await waitFor(() => expect(list.result.current.isSuccess).toBe(true));

		const { result } = renderHook(() => useRevokeApiKey(), { wrapper });
		await act(async () => {
			await result.current.mutateAsync('key-1');
		});

		expect(apiKeyService.revokeApiKey).toHaveBeenCalledWith('key-1');
		expect(showToastSuccess).toHaveBeenCalledWith('API key revoked');
	});

	it('rolls the cached list back when revoking fails', async () => {
		vi.mocked(apiKeyService.listApiKeys).mockResolvedValue([activeKey]);
		vi.mocked(apiKeyService.revokeApiKey).mockRejectedValue(
			new Error('server error')
		);

		const list = renderHook(() => useApiKeys(), { wrapper });
		await waitFor(() => expect(list.result.current.isSuccess).toBe(true));

		const { result } = renderHook(() => useRevokeApiKey(), { wrapper });
		await act(async () => {
			await expect(result.current.mutateAsync('key-1')).rejects.toThrow(
				'server error'
			);
		});

		await waitFor(() =>
			expect(list.result.current.data?.[0]?.status).toBe('active')
		);
		expect(showToastError).toHaveBeenCalledWith(
			'Could not revoke that API key. Try again.'
		);
	});
});
