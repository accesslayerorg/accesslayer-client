# Demo Data and Demo Mode

Some features in Access Layer Client still run on stub or simulated data while their API or contract integration is in progress. Issue #1559 makes those screens say so, and keeps simulated actions that would move funds from looking like real ones.

## Pieces

| File                                       | Purpose                                                                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/constants/demoData.ts`                | `DEMO_DATA_REGISTRY`: one entry for every feature that still runs on stub or simulated data.                                                            |
| `src/components/common/DemoDataBadge.tsx`  | Small "Demo data" pill for cards, panels, dialogs and table headers. The tooltip lists what is simulated.                                               |
| `src/components/common/DemoDataBanner.tsx` | Page or dialog banner that lists each feature, and says whether fund-moving actions are disabled or running in demo mode.                               |
| `src/utils/demoMode.utils.ts`              | `isDemoModeEnabled`, `getSimulatedActionState` for UI state, and `assertSimulatedActionAllowed` / `assertSimulatedCallAllowed` guards for submit paths. |

## Registry entries

Each entry in `DEMO_DATA_REGISTRY` has:

- `label`: short user-facing name, such as "Key staking".
- `description`: one user-facing sentence on what is invented or simulated.
- `movesFunds`: `true` when the simulated actions would move funds or keys if they were real.
- `simulatedCalls` (optional): contract call names that the shared simulated submit helpers (`submitWalletContractCall`, `submitStakingCall`, `submitContractCall`, `submitCreatorContractCall`) fake for this feature.
- `stubbedIn`: where the stub lives, for whoever connects the feature.

## Demo mode

Demo mode is controlled by configuration only, through `VITE_DEMO_MODE` (see `.env.example`).

- Off (the default, and production builds): screens backed by a registry entry show the badge or banner, and actions of features with `movesFunds: true` are disabled in the UI and refused by their submit paths.
- On (`VITE_DEMO_MODE=true`, for local development and preview builds): the badge and banner still show, and the simulated actions run so the flows can be exercised.
- Demo mode is always off when `VITE_STELLAR_NETWORK=mainnet`, whatever `VITE_DEMO_MODE` says.

The Vitest config sets `VITE_DEMO_MODE=true` so existing component tests keep exercising the simulated flows. Tests that cover the production default mock `@/utils/env.utils` (see `src/hooks/__tests__/simulatedActions.demoMode.test.tsx`).

## Label a stub-backed screen

1. Add an entry to `DEMO_DATA_REGISTRY` with a kebab-case id.
2. Render `<DemoDataBanner feature="your-id" />` at the top of the page or dialog, or `<DemoDataBadge feature="your-id" />` next to the heading of a card or panel.
3. If the feature moves funds, read `getSimulatedActionState('your-id')` in the component, disable the action when `isBlocked` is true and use `blockedReason` as the button title.
4. Guard the simulated submit path too: call `assertSimulatedActionAllowed('your-id')` before the simulated work, or list the contract call in `simulatedCalls` when it goes through one of the shared simulated submit helpers.

## Connect a feature

When a feature is wired to its real API or contract, delete its entry from `DEMO_DATA_REGISTRY`. Components and guards refer to features by string id and look them up in the registry, so the badge, banner and disabled state go away with that one deletion. Removing the now unused `feature` props and guard calls can follow in the same or a later pull request.

## Not listed

Services that only fall back to sample data when an API request fails (for example wallet activity and analytics) are not in the registry, because their data is real when the backend answers. Labelling those needs a per-response flag and is left as follow-up work.

## No mock records in production code (#1527)

Fixtures live in test folders (`src/test/fixtures`, `__tests__`, `e2e/fixtures`).
Production services call their API or contract and, when no backend exists,
show an empty or error state instead of invented records.

`pnpm check:mock-data` (`scripts/check-no-mock-data.mjs`) runs in CI and fails
when a module-level declaration in production code is named like mock data
(`MOCK_*`, `SAMPLE_*`, `FAKE_*`, `mockFoo`, `sampleFoo`, …).

Sample DCA plans seeded into storage by earlier builds are removed the next
time plans load.
