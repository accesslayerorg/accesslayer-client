# End-to-end smoke tests (Playwright)

Unit and integration tests run in jsdom. The Playwright suite in `e2e/` checks
the **built** app in a real browser for the core user journeys:

| Spec                       | Journeys                           |
| -------------------------- | ---------------------------------- |
| `e2e/browse.spec.ts`       | Home, marketplace, creator detail  |
| `e2e/search.spec.ts`       | Search results page, header search |
| `e2e/wallet-trade.spec.ts` | Wallet connect, buy, sell          |

Every journey runs on a desktop (`Desktop Chrome`) and a mobile (`Pixel 7`)
viewport.

## No real network or wallet

- `e2e/support/mockApi.ts` aborts every request that leaves the preview server
  and answers `/api/**` from `e2e/fixtures/api.fixtures.ts`.
- `e2e/support/mockWallet.ts` injects a mock EIP-1193 provider as
  `window.ethereum` (and a stub Freighter object). Requests it receives are
  recorded on `window.__e2eWalletCalls`.
- CI builds with `VITE_DEMO_MODE=true` on testnet, so trades are simulated.

Both mocks are applied automatically by the shared fixture in
`e2e/support/test.ts`; import `test` and `expect` from there.

## Running locally

```bash
pnpm install
pnpm test:e2e:install          # once: downloads Chromium
VITE_DEMO_MODE=true pnpm build # build the app the tests run against
pnpm test:e2e                  # starts `pnpm preview` and runs the suite
```

Useful flags:

```bash
pnpm test:e2e --project=desktop-chromium   # one viewport
pnpm test:e2e e2e/search.spec.ts           # one spec
pnpm test:e2e --ui                         # interactive mode
pnpm exec playwright show-trace test-results/<test>/trace.zip
```

If a preview server is already running on port 4173 it is reused locally. Set
`E2E_PORT` to use another port.

## CI

The `e2e` job in `.github/workflows/ci.yml` builds the app, runs the suite
headlessly (10-minute step limit, 9-minute global Playwright timeout) and,
when anything fails, uploads `test-results/` (traces) and `playwright-report/`
as the `playwright-traces` artifact.
