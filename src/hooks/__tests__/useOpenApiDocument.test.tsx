import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, type MockInstance } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useOpenApiDocument, OPENAPI_DOCUMENT_QUERY_KEY, OpenApiFetchError } from '@/hooks/useOpenApiDocument';

describe('useOpenApiDocument', () => {
	let queryClient: QueryClient;
	let fetchSpy: ReturnType<typeof vi.spyOn>;
	let fetchSpy: MockInstance<typeof fetch>;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
					retryDelay: 0,
				},
			},
		});
		fetchSpy = vi.spyOn(global, 'fetch');
		fetchSpy.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const mockOpenApiDoc = {
		openapi: '3.0.0',
		info: {
			title: 'Test API',
			version: '1.0.0',
		},
		paths: {
			'/test': {
				get: {
					operationId: 'getTest',
					responses: {
						'200': {
							description: 'Success',
						},
					},
				},
			},
		},
	};

	it('fetches OpenAPI document successfully', async () => {
		fetchSpy.mockResolvedValueOnce({
			ok: true,
			json: async () => mockOpenApiDoc,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.document).toEqual(mockOpenApiDoc);
		expect(result.current.isError).toBe(false);
		expect(result.current.error).toBeNull();
	});

	it('configures staleTime and gcTime', async () => {
		fetchSpy.mockResolvedValueOnce({
			ok: true,
			json: async () => mockOpenApiDoc,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		const query = queryClient
			.getQueryCache()
			.find({ queryKey: OPENAPI_DOCUMENT_QUERY_KEY });
		expect(query?.options.staleTime).toBe(5 * 60 * 1000);
		expect(query?.options.gcTime).toBe(30 * 60 * 1000);
	});

	it('handles HTTP error responses', async () => {
		fetchSpy.mockResolvedValueOnce({
		fetchSpy.mockResolvedValue({
			ok: false,
			status: 404,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.isError).toBe(true);
		expect(result.current.error).toBeTruthy();
		expect(result.current.error?.message).toContain('HTTP 404');
		expect(result.current.document).toBeUndefined();
	});

	it('handles fetch network errors', async () => {
		fetchSpy.mockRejectedValueOnce(new Error('Network failed'));

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		fetchSpy.mockRejectedValue(new Error('Network failed'));

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.isError).toBe(true);
		expect(result.current.error?.message).toContain('Network failed');
	});

	it('handles malformed JSON response', async () => {
		fetchSpy.mockResolvedValueOnce({
		fetchSpy.mockResolvedValue({
			ok: true,
			json: async () => {
				throw new Error('Invalid JSON');
			},
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.isError).toBe(true);
		expect(result.current.error?.message).toContain('not valid JSON');
	});

	it('handles non-object JSON response', async () => {
		fetchSpy.mockResolvedValueOnce({
		fetchSpy.mockResolvedValue({
			ok: true,
			json: async () => 'not an object',
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.isError).toBe(true);
		expect(result.current.error?.message).toContain('malformed');
	});

	it('handles null JSON response', async () => {
		fetchSpy.mockResolvedValueOnce({
		fetchSpy.mockResolvedValue({
			ok: true,
			json: async () => null,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.isError).toBe(true);
	});

	it('provides retry function that invalidates query', async () => {
		fetchSpy
			.mockResolvedValueOnce({
				ok: true,
				json: async () => mockOpenApiDoc,
			})
			.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ ...mockOpenApiDoc, info: { ...mockOpenApiDoc.info, version: '2.0.0' } }),
			});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);

		expect(result.current.document?.info?.version).toBe('1.0.0');

		result.current.retry();

		await waitFor(() => !result.current.isFetching);

		expect(result.current.document?.info?.version).toBe('2.0.0');
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.document?.info?.version).toBe('1.0.0');

		act(() => {
			result.current.retry();
		});

		await waitFor(() =>
			expect(result.current.document?.info?.version).toBe('2.0.0')
		);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
	});

	it('reports isFetching state', async () => {
		fetchSpy.mockImplementation(
			() => new Promise(resolve => setTimeout(() => resolve({
				ok: true,
				json: async () => mockOpenApiDoc,
			}), 50))
		);

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		expect(result.current.isFetching).toBe(true);

		await waitFor(() => !result.current.isFetching);

		expect(result.current.isFetching).toBe(false);
		await waitFor(() => expect(result.current.isFetching).toBe(false));
	});

	it('retries once on failure (retry: 1)', async () => {
		fetchSpy
			.mockRejectedValueOnce(new Error('First attempt failed'))
			.mockResolvedValueOnce({
				ok: true,
				json: async () => mockOpenApiDoc,
			});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.document).toEqual(mockOpenApiDoc);
		// 2 calls: initial + 1 retry
		expect(fetchSpy).toHaveBeenCalledTimes(2);
	});

	it('sends correct fetch headers', async () => {
		fetchSpy.mockResolvedValueOnce({
			ok: true,
			json: async () => mockOpenApiDoc,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(fetchSpy).toHaveBeenCalledWith(
			'/v1/openapi.json',
			expect.objectContaining({
				method: 'GET',
				headers: { Accept: 'application/json' },
			})
		);
	});

	it('handles abort signal', async () => {
				fetchSpy.mockImplementation(async (url, options) => {
		fetchSpy.mockImplementation(async (url, options) => {
			const signal = options?.signal as AbortSignal;
			if (signal?.aborted) {
				throw new DOMException('Aborted', 'AbortError');
			}
			return {
				ok: true,
				json: async () => mockOpenApiDoc,
			};
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.document).toEqual(mockOpenApiDoc);
	});

	it('preserves document while refetching', async () => {
		fetchSpy
			.mockResolvedValueOnce({
				ok: true,
				json: async () => mockOpenApiDoc,
			})
			.mockImplementation(
				() => new Promise(resolve => setTimeout(() => resolve({
					ok: true,
					json: async () => ({ ...mockOpenApiDoc, info: { ...mockOpenApiDoc.info, version: '2.0.0' } }),
				}), 100))
			);

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);

		const firstDoc = result.current.document;

		result.current.retry();

		// Document should be retained during refetch
		expect(result.current.document).toEqual(firstDoc);
		expect(result.current.isFetching).toBe(true);

		await waitFor(() => !result.current.isFetching);

		// Document should update after refetch completes
		expect(result.current.document?.info?.version).toBe('2.0.0');
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		const firstDoc = result.current.document;

		act(() => {
			result.current.retry();
		});

		await waitFor(() => expect(result.current.isFetching).toBe(true));

		// Document should be retained during refetch
		expect(result.current.document).toEqual(firstDoc);

		// Document should update after refetch completes
		await waitFor(() =>
			expect(result.current.document?.info?.version).toBe('2.0.0')
		);
	});

	it('disables refetch on window focus', async () => {
		fetchSpy.mockResolvedValueOnce({
			ok: true,
			json: async () => mockOpenApiDoc,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		const query = queryClient
			.getQueryCache()
			.find({ queryKey: OPENAPI_DOCUMENT_QUERY_KEY });
		expect(query?.options.refetchOnWindowFocus).toBe(false);
	});

	it('handles 500 server error', async () => {
		fetchSpy.mockResolvedValueOnce({
		fetchSpy.mockResolvedValue({
			ok: false,
			status: 500,
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => result.current.isError);
		await waitFor(() => expect(result.current.isError).toBe(true));

		expect(result.current.error?.message).toContain('HTTP 500');
	});

	it('handles empty 200 response', async () => {
		fetchSpy.mockResolvedValueOnce({
			ok: true,
			json: async () => ({}),
		});

		const { result } = renderHook(() => useOpenApiDocument(), { wrapper });

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.document).toEqual({});
		expect(result.current.isError).toBe(false);
	});
});

describe('OpenApiFetchError', () => {
	it('constructs error with message', () => {
		const error = new OpenApiFetchError('Test error');
		expect(error.message).toBe('Test error');
		expect(error.name).toBe('OpenApiFetchError');
		expect(error.status).toBeUndefined();
	});

	it('constructs error with status code', () => {
		const error = new OpenApiFetchError('Not found', 404);
		expect(error.message).toBe('Not found');
		expect(error.status).toBe(404);
	});
});
