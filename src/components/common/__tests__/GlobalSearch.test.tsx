import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import GlobalSearch from '../GlobalSearch';
import { searchService, type GlobalSearchResults } from '@/services/search.service';
import { BrowserRouter } from 'react-router';

const mockNavigate = vi.fn();

vi.mock('react-router', async () => {
	const actual = await vi.importActual('react-router');
	return {
		...actual,
		useNavigate: () => mockNavigate,
	};
});

vi.mock('@/services/search.service', () => ({
	searchService: {
		search: vi.fn(),
	},
}));

describe('GlobalSearch (#1053)', () => {
	const mockResults: GlobalSearchResults = {
		keys: [
			{
				id: 'key-1',
				title: 'Alpha Key',
				priceStroops: 25000000,
				creatorId: 'creator-alpha',
				category: 'Tech',
				change24h: 5.2,
			},
		],
		creators: [
			{
				id: 'creator-1',
				name: 'Alice Creator',
				socialHandle: 'alice_creator',
				isVerified: true,
			},
		],
		transactions: [
			{
				id: 'tx-1',
				hash: 'abc123def456',
				type: 'Buy',
			},
		],
	};

	beforeEach(() => {
		vi.clearAllMocks();
		vi.useFakeTimers({ shouldAdvanceTime: true });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('Cmd+K opens search input and focuses it', () => {
		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		expect(document.activeElement).not.toBe(input);

		// Trigger Cmd+K
		fireEvent.keyDown(window, { key: 'k', metaKey: true });
		expect(document.activeElement).toBe(input);

		input.blur();

		// Trigger Ctrl+K
		fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
		expect(document.activeElement).toBe(input);
	});

	it('debounce prevents excess API calls during typing (300ms debounce)', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'alp' } });

		// Should not be called immediately
		expect(searchService.search).not.toHaveBeenCalled();

		// Advance timer by 200ms (less than 300ms debounce)
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(searchService.search).not.toHaveBeenCalled();

		// Advance timer by another 100ms (total 300ms)
		await act(async () => {
			vi.advanceTimersByTime(100);
		});

		expect(searchService.search).toHaveBeenCalledTimes(1);
		expect(searchService.search).toHaveBeenCalledWith('alp');
	});

	it('coalesces rapid typing into a single fetch with the latest query', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'a' } });
		act(() => {
			vi.advanceTimersByTime(150);
		});
		fireEvent.change(input, { target: { value: 'al' } });
		act(() => {
			vi.advanceTimersByTime(150);
		});
		fireEvent.change(input, { target: { value: 'alp' } });
		expect(searchService.search).not.toHaveBeenCalled();

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		expect(searchService.search).toHaveBeenCalledTimes(1);
		expect(searchService.search).toHaveBeenCalledWith('alp');
	});

	it('fetches immediately on explicit submit without waiting for the debounce', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'alp' } });
		expect(searchService.search).not.toHaveBeenCalled();

		fireEvent.keyDown(input, { key: 'Enter' });
		expect(searchService.search).toHaveBeenCalledTimes(1);
		expect(searchService.search).toHaveBeenCalledWith('alp');

		await act(async () => {
			vi.advanceTimersByTime(300);
		});
		expect(searchService.search).toHaveBeenCalledTimes(1);
	});

	it('cancels the pending debounced fetch when the query is cleared', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'alp' } });
		fireEvent.click(screen.getByTestId('global-search-clear'));

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		expect(searchService.search).not.toHaveBeenCalled();
	});

	it('shows loading skeleton while query is fetching', async () => {
		let resolveSearch: (data: GlobalSearchResults) => void = () => {};
		const searchPromise = new Promise<GlobalSearchResults>(resolve => {
			resolveSearch = resolve;
		});
		vi.mocked(searchService.search).mockReturnValue(searchPromise);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'loading test' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		// Loading skeleton should be visible in dropdown
		expect(screen.getByTestId('global-search-dropdown')).toBeInTheDocument();
		expect(screen.getByTestId('global-search-loading')).toBeInTheDocument();

		// Resolve search
		await act(async () => {
			resolveSearch(mockResults);
		});

		// Loading skeleton is gone, results are rendered
		expect(screen.queryByTestId('global-search-loading')).not.toBeInTheDocument();
		expect(screen.getByTestId('global-search-group-keys')).toBeInTheDocument();
	});

	it('results grouped correctly by type in dropdown (Keys, Creators, Transactions)', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'Alpha' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-dropdown')).toBeInTheDocument();
		});

		// Verify Keys group
		expect(screen.getByTestId('global-search-group-keys')).toBeInTheDocument();
		expect(screen.getByTestId('global-search-item-key')).toHaveTextContent(
			'Alpha Key'
		);

		// Verify Creators group
		expect(screen.getByTestId('global-search-group-creators')).toBeInTheDocument();
		expect(screen.getByText('Alice Creator')).toBeInTheDocument();
		expect(screen.getByText('@alice_creator')).toBeInTheDocument();

		// Verify Transactions group
		expect(screen.getByTestId('global-search-group-transactions')).toBeInTheDocument();
		expect(screen.getByText('abc123def456')).toBeInTheDocument();
	});

	it('clicking a key result navigates to the correct detail page', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'Alpha' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-item-key')).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('global-search-item-key'));

		expect(mockNavigate).toHaveBeenCalledWith('/creator/creator-alpha');
		expect(screen.queryByTestId('global-search-dropdown')).not.toBeInTheDocument();
		expect(input).toHaveValue('');
	});

	it('clicking a creator result navigates to the creator profile page', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'Alice' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-item-creator')).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('global-search-item-creator'));

		expect(mockNavigate).toHaveBeenCalledWith('/creator/creator-1');
		expect(screen.queryByTestId('global-search-dropdown')).not.toBeInTheDocument();
		expect(input).toHaveValue('');
	});

	it('clicking a transaction result navigates to search results page', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'abc' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-item-transaction')).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('global-search-item-transaction'));

		expect(mockNavigate).toHaveBeenCalledWith('/search?q=abc&type=transactions');
		expect(screen.queryByTestId('global-search-dropdown')).not.toBeInTheDocument();
		expect(input).toHaveValue('');
	});

	it('empty state shown when no results match the query', async () => {
		vi.mocked(searchService.search).mockResolvedValue({
			keys: [],
			creators: [],
			transactions: [],
		});

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'xyzunknown' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-empty')).toBeInTheDocument();
		});

		expect(screen.getByText('No results found')).toBeInTheDocument();
		expect(
			screen.getByText(/No keys, creators, or transactions matching/i)
		).toBeInTheDocument();
	});

	it('clears dropdown and resets input on Escape key', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'Alpha' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-dropdown')).toBeInTheDocument();
		});

		fireEvent.keyDown(input, { key: 'Escape' });

		expect(input).toHaveValue('');
		expect(screen.queryByTestId('global-search-dropdown')).not.toBeInTheDocument();
	});

	it('closes dropdown on click outside', async () => {
		vi.mocked(searchService.search).mockResolvedValue(mockResults);

		render(
			<BrowserRouter>
				<div>
					<GlobalSearch />
					<div data-testid="outside-area">Outside</div>
				</div>
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'Alpha' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-dropdown')).toBeInTheDocument();
		});

		fireEvent.mouseDown(screen.getByTestId('outside-area'));

		expect(screen.queryByTestId('global-search-dropdown')).not.toBeInTheDocument();
	});

	it('shows only top 3 results per group and "View all" link when more than 3 results', async () => {
		const manyResults: GlobalSearchResults = {
			keys: [
				{ id: 'key-1', title: 'Key 1', priceStroops: 10000000, creatorId: 'creator-1' },
				{ id: 'key-2', title: 'Key 2', priceStroops: 20000000, creatorId: 'creator-2' },
				{ id: 'key-3', title: 'Key 3', priceStroops: 30000000, creatorId: 'creator-3' },
				{ id: 'key-4', title: 'Key 4', priceStroops: 40000000, creatorId: 'creator-4' },
			],
			creators: [
				{ id: 'creator-1', name: 'Creator 1' },
				{ id: 'creator-2', name: 'Creator 2' },
				{ id: 'creator-3', name: 'Creator 3' },
				{ id: 'creator-4', name: 'Creator 4' },
			],
			transactions: [
				{ id: 'tx-1', hash: 'hash1' },
				{ id: 'tx-2', hash: 'hash2' },
				{ id: 'tx-3', hash: 'hash3' },
				{ id: 'tx-4', hash: 'hash4' },
			],
		};

		vi.mocked(searchService.search).mockResolvedValue(manyResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'test' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-dropdown')).toBeInTheDocument();
		});

		// Should show "View all" link for keys
		expect(screen.getByTestId('global-search-view-all-keys')).toBeInTheDocument();
		expect(screen.getByText('View all 4 keys')).toBeInTheDocument();

		// Should show "View all" link for creators
		expect(screen.getByTestId('global-search-view-all-creators')).toBeInTheDocument();
		expect(screen.getByText('View all 4 creators')).toBeInTheDocument();

		// Should show "View all" link for transactions
		expect(screen.getByTestId('global-search-view-all-transactions')).toBeInTheDocument();
		expect(screen.getByText('View all 4 transactions')).toBeInTheDocument();
	});

	it('"View all" link navigates to search results page with correct filter', async () => {
		const manyResults: GlobalSearchResults = {
			keys: [
				{ id: 'key-1', title: 'Key 1', priceStroops: 10000000, creatorId: 'creator-1' },
				{ id: 'key-2', title: 'Key 2', priceStroops: 20000000, creatorId: 'creator-2' },
				{ id: 'key-3', title: 'Key 3', priceStroops: 30000000, creatorId: 'creator-3' },
				{ id: 'key-4', title: 'Key 4', priceStroops: 40000000, creatorId: 'creator-4' },
			],
			creators: [],
			transactions: [],
		};

		vi.mocked(searchService.search).mockResolvedValue(manyResults);

		render(
			<BrowserRouter>
				<GlobalSearch />
			</BrowserRouter>
		);

		const input = screen.getByTestId('global-search-input');
		fireEvent.change(input, { target: { value: 'test' } });

		await act(async () => {
			vi.advanceTimersByTime(300);
		});

		await waitFor(() => {
			expect(screen.getByTestId('global-search-view-all-keys')).toBeInTheDocument();
		});

		fireEvent.click(screen.getByTestId('global-search-view-all-keys'));

		expect(mockNavigate).toHaveBeenCalledWith('/search?q=test&type=keys');
	});
});
