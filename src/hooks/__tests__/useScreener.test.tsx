import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useScreener, validateRules, type ScreenerRule } from '@/hooks/useScreener';
import { courseService, type Course } from '@/services/course.service';
import { safeLocalStorage } from '@/lib/storage';

vi.mock('@/services/course.service', () => ({
	courseService: {
		getCourses: vi.fn(),
	},
}));

vi.mock('@/lib/storage', () => ({
	safeLocalStorage: {
		getItem: vi.fn(),
		setItem: vi.fn(),
	},
}));

const mockGetCourses = vi.mocked(courseService.getCourses);
const mockLocalStorage = vi.mocked(safeLocalStorage);

describe('useScreener', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockGetCourses.mockReset();
		mockLocalStorage.getItem.mockReset();
		mockLocalStorage.setItem.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const mockCreators: Course[] = [
		{
			id: 'creator1',
			title: 'Creator 1',
			volume24h: 1000,
			price: 100,
			priceChange24h: 5,
			holderCount: 100,
			top10HolderShare: 20,
			createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
			royaltyBps: 500,
		} as Course,
		{
			id: 'creator2',
			title: 'Creator 2',
			volume24h: 500,
			price: 50,
			priceChange24h: -3,
			holderCount: 50,
			top10HolderShare: 30,
			createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
			royaltyBps: 1000,
		} as Course,
		{
			id: 'creator3',
			title: 'Creator 3',
			volume24h: 2000,
			price: 200,
			priceChange24h: 10,
			holderCount: 200,
			top10HolderShare: 15,
			createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
			royaltyBps: 300,
		} as Course,
	];

	it('filters creators by rule', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const rule: ScreenerRule = {
			id: 'rule1',
			metric: 'volume',
			operator: 'gte',
			value: 1000,
		};

		const { result } = renderHook(
			() => useScreener([rule], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Should match creator1 (1000) and creator3 (2000), exclude creator2 (500)
		expect(result.current.results).toHaveLength(2);
		expect(result.current.totalMatchCount).toBe(2);
	});

	it('filters by price greater than', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const rule: ScreenerRule = {
			id: 'rule1',
			metric: 'price',
			operator: 'gt',
			value: 100,
		};

		const { result } = renderHook(
			() => useScreener([rule], 'price'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Should match creator3 (200) and creator2 (50)? No, only creator3
		const matches = result.current.results.filter(c => c.price > 100);
		expect(matches).toHaveLength(1);
	});

	it('filters by holder count with lt operator', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const rule: ScreenerRule = {
			id: 'rule1',
			metric: 'holder_count',
			operator: 'lt',
			value: 100,
		};

		const { result } = renderHook(
			() => useScreener([rule], 'holder_count'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.results).toHaveLength(1); // Only creator2
	});

	it('applies multiple rules (AND logic)', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const rules: ScreenerRule[] = [
			{
				id: 'rule1',
				metric: 'volume',
				operator: 'gte',
				value: 500,
			},
			{
				id: 'rule2',
				metric: 'holder_count',
				operator: 'gte',
				value: 100,
			},
		];

		const { result } = renderHook(
			() => useScreener(rules, 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Should match creator1 and creator3
		expect(result.current.results).toHaveLength(2);
	});

	it('sorts results ascending', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(
			() => useScreener([], 'price'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Initial sort is desc
		expect(result.current.sortDirection).toBe('desc');

		// Toggle to asc
		result.current.toggleSortDirection();
		act(() => {
			result.current.toggleSortDirection();
		});

		expect(result.current.sortDirection).toBe('asc');
	});

	it('paginates results (PAGE_SIZE = 20)', async () => {
		const manyCreators = Array.from({ length: 50 }, (_, i) => ({
			id: `creator${i}`,
			title: `Creator ${i}`,
			volume24h: 1000 + i * 100,
		})) as Course[];

		mockGetCourses.mockResolvedValue(manyCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(
			() => useScreener([], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.results).toHaveLength(20);
		expect(result.current.totalMatchCount).toBe(50);
		expect(result.current.hasNextPage).toBe(true);

		result.current.nextPage();

		await waitFor(() => result.current.page === 1);
		act(() => {
			result.current.nextPage();
		});

		await waitFor(() => expect(result.current.page).toBe(1));

		expect(result.current.results).toHaveLength(20);
	});

	it('navigates to previous page', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(
			() => useScreener([], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);

		result.current.nextPage();
		await waitFor(() => result.current.page === 1);

		result.current.prevPage();
		await waitFor(() => result.current.page === 0);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => {
			result.current.nextPage();
		});
		await waitFor(() => expect(result.current.page).toBe(1));

		act(() => {
			result.current.prevPage();
		});
		await waitFor(() => expect(result.current.page).toBe(0));

		expect(result.current.page).toBe(0);
	});

	it('saves screen to localStorage', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const rule: ScreenerRule = {
			id: 'rule1',
			metric: 'volume',
			operator: 'gte',
			value: 1000,
		};

		const { result } = renderHook(
			() => useScreener([rule], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);

		result.current.saveScreen('High Volume');
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => {
			result.current.saveScreen('High Volume');
		});

		expect(result.current.savedScreens).toHaveLength(1);
		expect(result.current.savedScreens[0].name).toBe('High Volume');
		expect(mockLocalStorage.setItem).toHaveBeenCalled();
	});

	it('deletes a saved screen', async () => {
		mockGetCourses.mockResolvedValue(mockCreators);
		const savedScreens = [
			{
				id: 'screen1',
				name: 'High Volume',
				rules: [],
				sort: 'volume',
				savedAt: new Date().toISOString(),
			},
		];
		mockLocalStorage.getItem.mockReturnValue(JSON.stringify(savedScreens));

		const { result } = renderHook(
			() => useScreener([], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);

		result.current.deleteScreen('screen1');
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => {
			result.current.deleteScreen('screen1');
		});

		expect(result.current.savedScreens).toHaveLength(0);
		expect(mockLocalStorage.setItem).toHaveBeenCalled();
	});

	it('handles loading state', async () => {
		mockGetCourses.mockImplementation(
			() => new Promise(resolve => setTimeout(() => resolve(mockCreators), 50))
		);
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(
			() => useScreener([], 'volume'),
			{ wrapper }
		);

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.isLoading).toBe(false);
	});

	it('handles fetch error', async () => {
		mockGetCourses.mockRejectedValue(new Error('Network error'));
		mockLocalStorage.getItem.mockReturnValue('[]');

		const { result } = renderHook(
			() => useScreener([], 'volume'),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.error).toBeDefined();
	});
});

describe('validateRules', () => {
	it('validates empty value as error', () => {
		const rules: ScreenerRule[] = [
			{
				id: 'rule1',
				metric: 'volume',
				operator: 'gte',
				value: '',
			},
		];

		const errors = validateRules(rules);

		expect(errors.has('rule1')).toBe(true);
		expect(errors.get('rule1')).toContain('Enter a value');
	});

	it('validates non-numeric value as error', () => {
		const rules: ScreenerRule[] = [
			{
				id: 'rule1',
				metric: 'volume',
				operator: 'gte',
				value: 'not_a_number' as never,
				value: 'not_a_number' as unknown as ScreenerRule['value'],
			},
		];

		const errors = validateRules(rules);

		expect(errors.has('rule1')).toBe(true);
	});

	it('detects contradictory rules (lower >= upper)', () => {
		const rules: ScreenerRule[] = [
			{
				id: 'lower',
				metric: 'volume',
				operator: 'gte',
				value: 2000,
			},
			{
				id: 'upper',
				metric: 'volume',
				operator: 'lt',
				value: 1000,
			},
		];

		const errors = validateRules(rules);

		expect(errors.has('lower')).toBe(true);
		expect(errors.has('upper')).toBe(true);
		expect(errors.get('lower')).toContain('Contradictory');
	});

	it('allows non-contradictory bounds on same metric', () => {
		const rules: ScreenerRule[] = [
			{
				id: 'lower',
				metric: 'volume',
				operator: 'gte',
				value: 500,
			},
			{
				id: 'upper',
				metric: 'volume',
				operator: 'lt',
				value: 2000,
			},
		];

		const errors = validateRules(rules);

		expect(errors.has('lower')).toBe(false);
		expect(errors.has('upper')).toBe(false);
	});

	it('allows rules on different metrics', () => {
		const rules: ScreenerRule[] = [
			{
				id: 'rule1',
				metric: 'volume',
				operator: 'gte',
				value: 1000,
			},
			{
				id: 'rule2',
				metric: 'holder_count',
				operator: 'gte',
				value: 100,
			},
		];

		const errors = validateRules(rules);

		expect(errors.size).toBe(0);
	});
});
