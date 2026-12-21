# Testing Conventions

How tests are structured in this repo, how to mock the seams (React Query,
wallet, browser APIs), and how to set up an integration test. For
util-specific guidance see the [Utils Testing Guide](./utils-testing-guide.md);
for what hooks should do on failure paths (and therefore what your tests
should assert), see [Error Handling in Hooks](./error-handling-in-hooks.md).

The runner is **Vitest** (`vitest.config.ts`: jsdom environment, globals
enabled, setup in `src/test/setup.ts`). Run everything with `pnpm test`, or a
single file with `pnpm test <path>`.

## File naming and co-location

Tests live in a `__tests__/` folder next to the code they exercise:

```
src/hooks/
  ├─ useFormatXlm.ts
  └─ __tests__/
      └─ useFormatXlm.test.ts
src/pages/
  ├─ LandingPage.tsx
  └─ __tests__/
      ├─ LandingPage.holdings.test.tsx                      ← unit-ish page test
      └─ LandingPage.sellFlow.integration.test.tsx          ← integration test
```

- **Unit tests**: `<name>.test.ts` / `<name>.test.tsx`.
- **Integration tests**: `<Page>.<feature>.integration.test.tsx` — one flow
  per file, named after the feature under test. Components may also co-locate
  a test directly beside the file (e.g.
  `src/components/common/__tests__/TradeDialog.clamp.integration.test.tsx`).
- Reference the issue number in the top-level `describe` when the test
  exists to lock in an issue's acceptance criteria, e.g.
  `describe('LandingPage sell flow end-to-end (#644)', …)`.

## Shared render helper

Use `renderWithProviders` from `@/test` instead of composing providers by hand.
It wraps the component in a fresh `QueryClientProvider`, `ThemeProvider`, and
`MemoryRouter`, seeds the requested theme in `localStorage`/`documentElement`,
and configures the mocked wagmi account/chain and watchlist wallet key:

```tsx
import { renderWithProviders, TEST_WALLET_ADDRESS } from '@/test';

const { queryClient } = renderWithProviders(<CreatorPage />, {
	route: '/creators/creator-1?tab=activity',
	theme: 'dark',
	wallet: { address: TEST_WALLET_ADDRESS, chainId: 84532 },
});
```

Options:

- `route`: initial `MemoryRouter` entry; `initialEntries`/`initialIndex` are
  available when a test needs a full history.
- `wallet`: `{ address, isConnected?, chainId?, connector? }`. Defaults to a
  disconnected wallet; passing an address implies `isConnected: true`.
- `theme`: `'light' | 'dark' | 'system'` (defaults to `'light'`).
- `queryClient`: pass a custom client; otherwise a fresh client with retries
  disabled is created for every render and returned on the result.

Tests still call `cleanup` in `afterEach` where needed; the helper does not
share query caches between renders.

For hook tests, use `renderHookWithProviders` from `@/test`. It wraps
`renderHook` in the same provider stack, applies the same theme/wallet options,
and returns the fresh `queryClient` alongside the `renderHook` result:

```ts
const { result, queryClient } = renderHookWithProviders(
	() => useVaultPosition(wallet),
	{ wallet: { address: TEST_WALLET_ADDRESS } }
);
```

## Mocking React Query responses

There are two established patterns — pick based on what the test is about.

**1. Mock the service, keep React Query real** (preferred for integration
tests — caching, invalidation and optimistic updates stay honest):

```tsx
import { courseService } from '@/services/course.service';
import { renderWithProviders } from '@/test';

vi.mock('@/services/course.service', () => ({
	courseService: { getCourses: vi.fn() },
}));
const mockGetCourses = vi.mocked(courseService.getCourses);

// in the test:
mockGetCourses.mockResolvedValue([…fixtures…]);
renderWithProviders(<LandingPage />, { route: '/discover' });
```

Always use a **fresh `QueryClient` per render** — `renderWithProviders` does
this automatically (never share one between tests; cached data leaks across
cases) — and keep retries disabled so failure-path tests don't wait on backoff.

**2. Mock the hook module wholesale** (for unit tests where query machinery
is noise):

```tsx
vi.mock('@/hooks/useWallet', () => ({
	useTradeMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
	useWalletHoldings: () => ({ data: [] }),
}));
```

Anything rendering a component that calls `useQuery`/`useMutation` **must**
use `renderWithProviders` (or a `QueryClientProvider`) unless every such hook
is mocked out — a missing provider fails with `No QueryClient set`.

## Mocking wallet connection state

Global test setup mocks wagmi's `useAccount`, `useChainId`, `useConnect`,
`useDisconnect`, and `useReconnect`. For components that only need an account
or chain, pass `wallet` to `renderWithProviders` instead of adding another
`vi.mock('wagmi', …)`:

```tsx
renderWithProviders(<MyCreatorPage />, {
	wallet: { address: TEST_WALLET_ADDRESS, chainId: 84532 },
});
```

Wallet data hooks in `src/hooks/useWallet.ts` (`useWalletHoldings`,
`useWalletActivity`, `useTradeMutation`) can still be mocked at that seam:

```tsx
vi.mock('@/hooks/useWallet', () => ({
	// "connected wallet holding 2 keys of creator-a"
	useWalletHoldings: () => ({
		data: [
			{
				creatorId: 'creator-a',
				quantity: 2,
				priceStroops: 500_000,
				price: 0.05,
				pending: false,
			},
		],
	}),
	useTradeMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
```

For full-flow tests, prefer **not** mocking `useWallet` at all: the demo
wallet seeds the featured creator with 3 held keys, and the real
`useTradeMutation` exercises the optimistic-update and invalidation paths
(see `LandingPage.sellFlow.integration.test.tsx`). Demo trade submissions
resolve immediately with a transaction hash; do not rely on timers to simulate
a successful on-chain mutation.

## Integration test setup

The standard shell for a page-level integration test:

1. **Providers**: call `renderWithProviders` from `@/test` — it supplies a
   fresh query client and `MemoryRouter` for pages that use react-router hooks.
2. **Service mocks**: `vi.mock('@/services/course.service')` and resolve
   fixture data per test; use `@/test/builders` for common shapes.
3. **Toast sink**: mock `@/utils/toast.util` and assert on
   `showToast.success` / `error` / `transactionSuccess` calls instead of
   scraping toast DOM (no `<Toaster/>` is mounted in tests).
4. **Presentation mocks** (copy from an existing integration test):
   `framer-motion` (pass-through elements), `@/components/common/CreatorCard`
   (lightweight article), `StellarConnectionQualityBadge`,
   `FeaturedCreatorAudienceChip`, and network/staleness hooks
   (`useNetworkMismatch`, `useStaleData`) pinned to healthy values.
5. **Browser API stubs**: global setup installs `localStorage`,
   `sessionStorage`, and `matchMedia` automatically. Suites that need a
   different `matchMedia` result or an `IntersectionObserver` should use
   `installMatchMedia` / `installIntersectionObserverStub` from `@/test`
   (the storage stub is `installStorageStub`).
6. **Cleanup**: `afterEach(cleanup)` where a suite manages unmounts itself —
   automatic unmount is not enabled.

## Available test utilities

Shared helpers are exported from `@/test` (`src/test/index.ts`):

| Utility                                                                                                        | What it does                                                     |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `renderWithProviders(ui, options?)`                                                                            | fresh query client + router + theme + wallet seams               |
| `renderHookWithProviders(hook, options?)`                                                                      | same provider stack for hooks, plus the fresh `queryClient`      |
| `createDeferred<T>()`                                                                                          | manually resolve/reject a promise in pending-state tests         |
| `createTestQueryClient(defaultOptions?)`                                                                       | fresh `QueryClient` with retries disabled                        |
| `buildCreator`, `buildHeldKeyPosition`, `buildWalletActivityTrade`, `buildProposalVote`, `buildKeyBuybackInfo` | domain fixtures with sensible defaults and overrides             |
| `installStorageStub(property)`                                                                                 | Node-version-proof `localStorage`/`sessionStorage` stub          |
| `installMatchMedia({ prefersDark? })`                                                                          | jsdom-friendly `window.matchMedia` stub                          |
| `installIntersectionObserverStub()`                                                                            | minimal `IntersectionObserver` for infinite-scroll tests         |
| `TEST_WALLET_ADDRESS`, `TEST_CREATOR_ADDRESS`                                                                  | reusable test addresses                                          |
| `src/test/setup.ts`                                                                                            | global setup: jest-dom matchers, wagmi hook mocks, browser stubs |

Suite-specific helpers that are not broadly reusable (for example
`confirmTrade` and `dispatchRejection`) can stay next to their tests. If you
find yourself copying more than two setup pieces into a new file, promote them
into `src/test/` in the same PR.

## Test ids for actions

Add a `data-testid` only when a test needs a deterministic handle on an
**interactive control** or a meaningful async state. Prefer `getByRole` when
an accessible name is stable; add a test id when the label changes with state
(e.g. `Buy Key` → `Retry Purchase`), when several identical controls share a
page, or when copy is likely to change. Static text, decorative wrappers and
one-off headings do not get test ids.

Format: lowercase `kebab-case`, shaped as `<area>-<action-or-element>[-<role>]`:

- `<area>` is the feature or component that owns the control (`marketplace`,
  `creator-card`, `key-factory`).
- `<action-or-element>` describes what it does (`buy`, `load-more`,
  `sort-select`), never its current label or state.
- `<role>` (`button`, `link`, `select`, `input`) is added when the element type
  is not already in the name. Pagination controls historically omit it
  (`trade-history-load-more`, `marketplace-load-more`) — keep that pattern for
  load-more buttons.

Ids stay stable across copy changes, pending/success states and re-renders;
never interpolate dynamic values (creator names, prices, indices) into an
action's id. Shared components accept an optional `'data-testid'` prop from
the caller (see `WatchlistButton`) instead of hard-coding a caller-specific id.

Current marketplace action ids:

| Test id                         | Element                                           |
| ------------------------------- | ------------------------------------------------- |
| `marketplace-load-more`         | Load more creators button on the listing page     |
| `creator-card-buy-button`       | Buy Key / Retry Purchase button on a creator card |
| `creator-card-watchlist-button` | Bookmark toggle on a creator card                 |

## What good assertions look like here

- Assert **user-visible outcomes** (rendered text, toast calls, holdings
  rows), not internal state.
- For flows with optimistic updates, assert both the intermediate state
  (pending) and the settled state where practical.
- Error paths deserve their own tests — see
  [Error Handling in Hooks](./error-handling-in-hooks.md) for the expected
  failure behaviour to pin down.
- On-chain mutations must pass results through `requireTransactionHash`.
  Results without a non-empty transaction hash reject rather than report
  success; assert both the returned hash and its explorer URL in mutation
  tests. Do not use `setTimeout` in a mutation function to simulate a
  successful submission.
