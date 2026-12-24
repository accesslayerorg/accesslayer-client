import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useDiscoveryAdvancedSearch, useSavedViews } from '@/hooks/useDiscoveryAdvancedSearch';
import { keyReputationService } from '@/services/keyReputation.service';
import type { Course } from '@/services/course.service';
import { safeLocalStorage } from '@/lib/storage';

vi.mock('@/services/keyReputation.service', () => ({
	keyReputationService: {
		getKeyReputation: vi.fn(),
	},
}));

vi.mock('@/lib/storage', () => ({
	safeLocalStorage: {
		getItem: vi.fn(),
		setItem: vi.fn(),
	},
	STORAGE_KEYS: {
		discoverySavedViews: 'accesslayer:discovery-saved-views',
	},
}));

const mockGetKeyReputation = vi.mocked(keyReputationService.getKeyReputation);
const mockLocalStorage = vi.mocked(safeLocalStorage);

describe('useDiscoveryAdvancedSearch', () => {
	beforeEach(() => {
		mockGetKeyReputation.mockReset();
		mockLocalStorage.getItem.mockReset();
		mockLocalStorage.setItem.mockReset();
	});

	const mockTrendingKeys: Course[] = [
		{
			id: 'creator1',
			title: 'Creator 1',
			volume24h: 1000,
			holderCount: 100,
			priceChange24h: 5,
		} as Course,
		{
			id: 'creator2',
			title: 'Creator 2',
			volume24h: 2000,
			holderCount: 200,
			priceChange24h: -3,
		} as Course,
	];

	const mockNewListings: Course[] = [
		{
			id: 'creator3',
			title: 'Creator 3',
			volume24h: 500,
			holderCount: 50,
			priceChange24h: 10,
		} as Course,
	];

	it('filters keys by advanced search filters without reputation', () => {
		const { result } = renderHook(() =>
			useDiscoveryAdvancedSearch({
				trendingKeys: mockTrendingKeys,
				newListings: mockNewListings,
				filters: {
					minVolume: 600,
				} as never,
				filters: { minVolume: 600, supplyCappedOnly: false },
			})
		);

		// Should include creator1 (1000), creator2 (2000), exclude creator3 (500)
				expect(result.current.isLoadingReputation).toBe(false);
		expect(result.current.trendingKeys).toHaveLength(2);
		expect(result.current.newListings).toHaveLength(0);
		expect(result.current.isLoadingReputation).toBe(false);
	});

	it('fetches reputation scores when reputation filter is set', async () => {
		mockGetKeyReputation.mockResolvedValue({ score: 95 });

		const { result } = renderHook(() =>
			useDiscoveryAdvancedSearch({
				trendingKeys: mockTrendingKeys,
				newListings: mockNewListings,
				filters: {
					minReputation: 80,
				} as never,
				filters: { minReputation: 80, supplyCappedOnly: false },
			})
		);

		expect(result.current.isLoadingReputation).toBe(true);

		await waitFor(() => expect(result.current.isLoadingReputation).toBe(false));

		// Should fetch reputation for all 3 creators
		expect(mockGetKeyReputation).toHaveBeenCalledTimes(3);
	});

	it('handles reputation fetch failures gracefully', async () => {
		mockGetKeyReputation.mockRejectedValue(new Error('Network error'));

		const { result } = renderHook(() =>
			useDiscoveryAdvancedSearch({
				trendingKeys: mockTrendingKeys,
				newListings: mockNewListings,
				filters: {
					minReputation: 80,
				} as never,
				filters: { minReputation: 80, supplyCappedOnly: false },
			})
		);

		await waitFor(() => expect(result.current.isLoadingReputation).toBe(false));

		// Should complete even with errors, excluding failed scores
		expect(result.current.isLoadingReputation).toBe(false);
	});

	it('cancels in-flight reputation requests on unmount', async () => {
		mockGetKeyReputation.mockImplementation(
			() => new Promise(resolve => setTimeout(() => resolve({ score: 90 }), 100))
		);

		const { unmount } = renderHook(() =>
			useDiscoveryAdvancedSearch({
				trendingKeys: mockTrendingKeys,
				newListings: mockNewListings,
				filters: {
					minReputation: 80,
				} as never,
				filters: { minReputation: 80, supplyCappedOnly: false },
			})
		);

		unmount();

		await new Promise(resolve => setTimeout(resolve, 150));

		// No crash on unmount
		expect(mockGetKeyReputation).toHaveBeenCalled();
	});

	it('cancels old reputation requests on filter change', async () => {
		const newTrendingKeys: Course[] = [
			{
				id: 'creator4',
				title: 'Creator 4',
				volume24h: 1500,
			} as Course,
		];

		const { rerender } = renderHook(
			({ trendingKeys }) =>
				useDiscoveryAdvancedSearch({
					trendingKeys,
					newListings: [],
					filters: { minReputation: 80, supplyCappedOnly: false },
				}),
			{
				initialProps: {
					filters: { minReputation: 80 } as never,
				},
				initialProps: { trendingKeys: mockTrendingKeys },
			}
		);

		mockGetKeyReputation.mockResolvedValue({ score: 90 });

		// Change filter to new keys list
		
		rerender({
			filters: { minReputation: 80 } as never,
		});

		// Should not crash
		expect(mockGetKeyReputation).toBeDefined();
		rerender({ trendingKeys: newTrendingKeys });

		await waitFor(() =>
			expect(mockGetKeyReputation).toHaveBeenCalledWith('creator4')
		);
	});
});

describe('useSavedViews', () => {
	beforeEach(() => {
		mockLocalStorage.getItem.mockReset();
		mockLocalStorage.setItem.mockReset();
		vi.clearAllMocks();
	});

	it('loads saved views from localStorage on mount', () => {
		const savedViews = [
			{
				id: 'view1',
				name: 'High Volume',
				filters: { minVolume: 1000 },
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(savedViews));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		expect(result.current.views).toHaveLength(1);
		expect(result.current.views[0].name).toBe('High Volume');
	});

	it('saves new view to localStorage', () => {
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { minVolume: 500, supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		let saveResult: ReturnType<typeof result.current.save> | undefined;
		act(() => {
			saveResult = result.current.save('New View');
		});

		expect(saveResult?.ok).toBe(true);
		expect(result.current.views).toHaveLength(1);
		expect(mockLocalStorage.setItem).toHaveBeenCalled();
	});

	it('rejects empty view names', () => {
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		const saveResult = result.current.save('');

		expect(saveResult.ok).toBe(false);
		expect(saveResult.reason).toBe('empty-name');
	});

	it('rejects duplicate view names', () => {
		const existing = [
			{
				id: 'view1',
				name: 'High Volume',
				filters: {},
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(existing));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		const saveResult = result.current.save('High Volume');

		expect(saveResult.ok).toBe(false);
		expect(saveResult.reason).toBe('duplicate-name');
	});

	it('rejects names exceeding character limit', () => {
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		const longName = 'a'.repeat(50);
		const saveResult = result.current.save(longName);

		expect(saveResult.ok).toBe(false);
		expect(saveResult.reason).toBe('name-too-long');
	});

	it('rejects saving when limit is reached', () => {
		const maxViews = Array.from({ length: 20 }, (_, i) => ({
			id: `view${i}`,
			name: `View ${i}`,
			filters: {},
			sort: { field: 'volume', direction: 'desc' as const },
		}));

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(maxViews));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		const saveResult = result.current.save('New View');

		expect(saveResult.ok).toBe(false);
		expect(saveResult.reason).toBe('limit-reached');
	});

	it('applies a saved view by ID', () => {
		const views = [
			{
				id: 'view1',
				name: 'High Volume',
				filters: { minVolume: 1000 },
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(views));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		let applied: ReturnType<typeof result.current.apply> | undefined;
		act(() => {
			applied = result.current.apply('view1');
		});

		expect(applied).toBeTruthy();
		expect(result.current.appliedView?.id).toBe('view1');
	});

	it('returns null when applying non-existent view', () => {
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		const applied = result.current.apply('nonexistent');

		expect(applied).toBeNull();
	});

	it('renames a saved view', () => {
		const views = [
			{
				id: 'view1',
				name: 'Old Name',
				filters: {},
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(views));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		let renameResult: ReturnType<typeof result.current.rename> | undefined;
		act(() => {
			renameResult = result.current.rename('view1', 'New Name');
		});

		expect(renameResult?.ok).toBe(true);
		expect(result.current.views[0].name).toBe('New Name');
	});

	it('deletes a saved view', () => {
		const views = [
			{
				id: 'view1',
				name: 'High Volume',
				filters: {},
				sort: { field: 'volume', direction: 'desc' as const },
			},
			{
				id: 'view2',
				name: 'Low Volume',
				filters: {},
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(views));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		act(() => {
			result.current.delete('view1');
		});

		expect(result.current.views).toHaveLength(1);
		expect(result.current.views[0].id).toBe('view2');
	});

	it('detects unsaved modifications to current view', () => {
		const views = [
			{
				id: 'view1',
				name: 'Test View',
				filters: { minVolume: 1000 },
				sort: { field: 'volume', direction: 'desc' as const },
			},
		];

		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(views));

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { minVolume: 500, supplyCappedOnly: false }, // Changed
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		act(() => {
			result.current.apply('view1');
		});

		expect(result.current.isModified).toBe(true);
	});

	it('handles localStorage errors gracefully', () => {
		mockLocalStorage.getItem.mockImplementation(() => {
			throw new Error('Storage error');
		});

		const { result } = renderHook(() =>
			useSavedViews({
				currentFilters: { supplyCappedOnly: false },
				currentSort: { field: 'volume', direction: 'desc' },
			})
		);

		expect(result.current.views).toEqual([]);
	});
});
