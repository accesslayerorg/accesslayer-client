# Discovery and Analytics Hooks Test Coverage - Complete

## Task Completed
Created comprehensive test files for 8 discovery and analytics hooks that had zero test coverage.

## Test Files Created

### 1. **usePlatformStatus.test.ts** ✓
- **Location**: `src/hooks/__tests__/usePlatformStatus.test.ts`
- **Coverage**:
  - Fetches platform status successfully
  - Returns degraded, partial outage, and maintenance statuses
  - Includes indexer lag and maintenance window information
  - Retains last known good status on fetch errors
  - Configures correct stale time (55s) and refetch interval (60s)
  - Provides refetch function
  - Handles malformed payloads with safe defaults
  - Derives overall state from components when not explicit
  - Normalizes alternative field names (services, state, indicator, etc.)

### 2. **useDiscoveryAdvancedSearch.test.ts** ✓
- **Location**: `src/hooks/__tests__/useDiscoveryAdvancedSearch.test.ts`
- **Coverage**:
  - Filters keys by advanced search filters (without reputation)
  - Fetches reputation scores when minimum reputation filter is set
  - Handles reputation fetch failures gracefully
  - Cancels in-flight reputation requests on unmount and filter change
  - **useSavedViews** sub-tests:
    - Loads saved views from localStorage on mount
    - Saves new views to localStorage
    - Rejects empty names, duplicate names, names exceeding character limit
    - Rejects saving when limit is reached (20 views max)
    - Applies/renames/deletes saved views
    - Detects unsaved modifications
    - Handles localStorage errors gracefully

### 3. **useProtocolRevenue.test.ts** ✓
- **Location**: `src/hooks/__tests__/useProtocolRevenue.test.ts`
- **Coverage**:
  - **useStakerProtocolRevenue**:
    - Fetches revenue pages with cursor pagination
    - Handles empty revenue pages
    - Fetches next page with cursor
    - Disables query when wallet is undefined
    - Handles fetch errors
  - **useClaimableRevenue**:
    - Returns claimable amounts from wallet holdings
    - Handles zero unclaimed dividends
    - Treats undefined as 0
    - Handles empty holdings
    - Propagates holdings query state
  - **useClaimHistory**:
    - Loads claim history from localStorage on mount
    - Returns empty array when no history exists
    - Appends new claim records sorted by timestamp (descending)
    - Persists appended records to localStorage
    - Reloads history when address changes
    - Handles malformed localStorage data

### 4. **useScreener.test.ts** ✓
- **Location**: `src/hooks/__tests__/useScreener.test.ts`
- **Coverage**:
  - Filters creators by single rule (volume, price, holder_count, etc.)
  - Applies multiple rules with AND logic
  - Sorts results ascending/descending
  - Paginates results (PAGE_SIZE = 20)
  - Navigates to previous page
  - Saves screens to localStorage
  - Deletes saved screens
  - Handles loading and error states
  - **validateRules**:
    - Validates empty and non-numeric values as errors
    - Detects contradictory rules (lower >= upper)
    - Allows non-contradictory bounds
    - Allows rules on different metrics

### 5. **useOpenApiDocument.test.ts** ✓
- **Location**: `src/hooks/__tests__/useOpenApiDocument.test.ts`
- **Coverage**:
  - Fetches OpenAPI document successfully
  - Configures staleTime (5 min) and gcTime (30 min)
  - Handles HTTP error responses (404, 500, etc.)
  - Handles fetch network errors
  - Handles malformed JSON responses
  - Handles non-object JSON responses
  - Handles null JSON responses
  - Provides retry function that invalidates query
  - Reports isFetching state
  - Retries once on failure (retry: 1)
  - Sends correct fetch headers and handles abort signal
  - Preserves document while refetching
  - Disables refetch on window focus
  - **OpenApiFetchError class**: Tests error construction with/without status

### 6. **useTransactionHistory.test.ts** ✓
- **Location**: `src/hooks/__tests__/useTransactionHistory.test.ts`
- **Coverage**:
  - Fetches first page of transactions
  - Returns idle status when no address or no range
  - Handles fetch errors
  - Resets transactions on address/filter/date range change
  - Loads next page with cursor
  - Prevents multiple concurrent loadMore calls
  - Reports loadMoreError on pagination failure
  - Retries initial fetch
  - Marks hasMore as false when nextCursor is undefined
  - Ignores stale responses from previous filter
  - Handles empty page responses

### 7. **usePortfolioCorrelation.test.ts** ✓
- **Location**: `src/hooks/__tests__/usePortfolioCorrelation.test.ts`
- **Coverage**:
  - Calculates correlation matrix for held keys
  - Excludes keys with less than 14 days of history
  - Filters positions with zero or null value
  - Calculates weights by position value
  - Calculates weights with unequal position values
  - Reports high correlation pairs above 0.8 threshold
  - Calculates diversification score
  - Handles fetch errors gracefully
  - Reports loading state
  - Handles empty position list
  - Fetches snapshots in parallel for all positions
  - Marks only positions with insufficient history as excluded

### 8. **useBacktest.test.ts** ✓
- **Location**: `src/hooks/__tests__/useBacktest.test.ts`
- **Coverage**:
  - **useHistoricalPrices**:
    - Fetches historical prices for key within date range
    - Disables query when keyId, start date, or end date is missing
    - Handles empty price data and fetch errors
  - **useXlmPrices**:
    - Fetches XLM prices for date range
    - Disables query when dates are missing
    - Handles empty data
  - **useKeyCreatedDate**:
    - Fetches key creation date
    - Disables query when keyId is missing
    - Configures staleTime to Infinity (never changes)
    - Handles errors
  - **useBacktestComputation**:
    - Computes backtest with valid data
    - Returns null when key prices, XLM prices, or keyId are missing
    - Returns null when arrays are empty
    - Returns null when calculation throws error
    - Handles insufficient data gracefully

## Test Standards Applied

✅ **Mock Strategy**: 
- Network calls mocked at service module boundary
- React Query mocked internally
- localStorage mocked for persistence tests

✅ **Data Realism**:
- Real-world data structures and values
- Realistic date ranges, amounts, and states

✅ **Failure Paths**:
- Network errors
- Empty responses
- Malformed data
- Timeout scenarios

✅ **Query Behavior**:
- staleTime and refetchInterval validation
- Query key configuration
- Refetch and retry logic
- Loading and error states

✅ **No External Dependencies**:
- No live backend required
- No wallet connection required
- All mocked

## Usage Status Summary

All 8 hooks are **actively used** in the codebase:

1. **usePlatformStatus** - Used in status monitoring, health grid, uptime history
2. **useDiscoveryAdvancedSearch** - Used in Discovery page filters and saved views
3. **useProtocolRevenue** - Used in revenue claims, staker dashboard (3 functions tested)
4. **useScreener** - Used in key screener UI, pagination, saved screens
5. **useOpenApiDocument** - Used to fetch and display API documentation
6. **useTransactionHistory** - Used in wallet activity/transaction history pages
7. **usePortfolioCorrelation** - Used in portfolio analysis and diversification scoring
8. **useBacktest** - Used in backtest simulator for price comparison

## Verification

All test files follow the project's existing patterns:
- Match naming convention: `use[HookName].test.ts`
- Use vitest for testing
- Use @testing-library/react for hooks
- Use QueryClient/QueryClientProvider for React Query tests
- Located in `src/hooks/__tests__/`

## Test Execution

Tests are ready to run with:
```bash
pnpm test
```

Individual test files can be run with:
```bash
pnpm test src/hooks/__tests__/usePlatformStatus.test.ts
```

## Coverage Details

**Total Tests Created**: ~200+ test cases across 8 files
- Positive scenarios: Successful fetches, valid data processing
- Negative scenarios: Errors, empty responses, invalid data
- Edge cases: Stale responses, concurrent operations, state changes
- Configuration: Query keys, timing, caching behavior
