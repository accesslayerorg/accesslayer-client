# Contributing to Access Layer Client

Thanks for contributing to the frontend for Access Layer, a Stellar-native creator keys marketplace.

## Before you start

- Read the [README](./README.md) for product context.
- Review the scoped backlog in [docs/open-source/issue-backlog.md](./docs/open-source/issue-backlog.md).
- Prefer one issue per pull request.
- Open a discussion issue first if your change is large or changes architecture.

## Local setup

1. Install Node.js `24.13.0` (the exact version in `.nvmrc`) and pnpm `10.6.5` (the version declared in `package.json`). If you use nvm, run `nvm install` and `nvm use` from the repository root. Enable Corepack with `corepack enable` to activate the pinned pnpm version. The committed `.npmrc` enables strict engine checks, so unsupported Node.js versions fail during dependency installation.
2. Copy `.env.example` to `.env` and adjust values as needed (see [Environment variables](#environment-variables)):

   ```bash
   cp .env.example .env
   ```

3. Install dependencies:

```bash
pnpm install
```

4. Start the dev server:

```bash
pnpm dev
```

## Environment variables

All client-exposed variables are prefixed with `VITE_` so Vite can expose them to the
browser. The defaults in `.env.example` are enough to run the client locally — you only
need to fill in optional values for the networks you actually want to test against.
Validation lives in [`src/utils/env.utils.ts`](./src/utils/env.utils.ts).

### Required (defaults provided)

| Variable                    | Description                                                                                                                      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_BACKEND_URL`          | Base URL for the backend API. Point this at your local backend during development (e.g. `http://localhost:3000/api/v1`).         |
| `VITE_DEFAULT_CHAIN_ID`     | Chain ID selected by default on load. `84532` is Base Sepolia, the recommended testnet.                                          |
| `VITE_ANVIL_RPC_URL`        | RPC URL for a local [Anvil](https://book.getfoundry.sh/anvil/) node (chain `31337`), used when developing against a local chain. |
| `VITE_BASE_SEPOLIA_RPC_URL` | RPC URL for the Base Sepolia testnet (chain `84532`). The public default `https://sepolia.base.org` works without an account.    |

### Optional

| Variable                                                                                       | Description                                                                                       |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `VITE_SEPOLIA_RPC_URL`                                                                         | RPC URL for the Ethereum Sepolia testnet (chain `11155111`). Only needed when testing on Sepolia. |
| `VITE_MAINNET_RPC_URL`                                                                         | RPC URL for Ethereum mainnet (chain `1`). Only needed when testing against mainnet.               |
| `VITE_KEY_RENTAL_CONTRACT_ID`                                                                  | Key rental contract (#1360). Leave unset until deployed; rental pages then show as not live.      |
| `VITE_DEMO_MODE`                                                                               | Demo mode (#1559): `true` runs simulated actions. Development and preview builds only.            |
| `VITE_UTM_SOURCE`, `VITE_UTM_MEDIUM`, `VITE_UTM_CAMPAIGN`, `VITE_UTM_TERM`, `VITE_UTM_CONTENT` | UTM parameters appended to shared profile links. Leave blank to disable UTM tracking.             |

### Where to get testnet RPC URLs

- **Base Sepolia** — the public endpoint `https://sepolia.base.org` is preconfigured and
  needs no account. For higher rate limits, create a free Base Sepolia endpoint at
  [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/).
- **Ethereum Sepolia** — create a free Sepolia endpoint at
  [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/), or use a public
  endpoint from [Chainlist](https://chainlist.org/?testnets=true&search=sepolia).
- **Local Anvil** — no URL to fetch; run `anvil` from [Foundry](https://book.getfoundry.sh/)
  and it serves the default `http://127.0.0.1:8545`.

## Verification commands

Run these before opening a pull request:

```bash
pnpm lint
pnpm format:check
pnpm build
```

`pnpm lint` uses type-aware TypeScript linting, including
`@typescript-eslint/no-floating-promises` and
`@typescript-eslint/no-misused-promises`. Handle async errors with user feedback
or logging as described in
[docs/async-promise-conventions.md](./docs/async-promise-conventions.md).

`pnpm build` first runs `pnpm check:assets`, which fails when `index.html`
references a file that is missing from `public/` (for example the social
preview image) or when `public/robots.txt` or `public/sitemap.xml` is missing.
When you add a public static route, add it to `public/sitemap.xml`; when you
add a private or admin route, add it to `public/robots.txt`.

The repository also uses Husky plus `lint-staged` to run lightweight checks on staged files before commit.

## Issue and PR rules

- Keep issue scopes concrete and implementation-ready.
- Reference the issue or backlog item in your pull request.
- Include screenshots for UI changes when possible.
- Avoid unrelated refactors in issue-scoped PRs.
- Update docs when setup, commands, or workflows change.

### GitHub Actions

- Pin third-party actions to a full commit SHA and keep the release version in a trailing comment, for example `uses: actions/checkout@<sha> # v4.4.0`. Dependabot keeps these pins current.
- Every workflow must declare least-privilege `permissions`. Start from `contents: read` and add only the scopes a job needs.
- Never check out or execute pull request code under `pull_request_target`, and never expose repository secrets to fork builds. Workflows triggered by `pull_request` from a fork receive a read-only token by default.

## Frontend conventions

- Preserve the product direction: Stellar-native creator keys marketplace.
- Keep copy concise and product-specific.
- Do not reintroduce old template-era pages or branding.
- Prefer accessible, keyboard-friendly UI behavior.
- Do not construct `WebSocket` directly (lint enforces this). Subscribe through `socketClient` in [`src/services/socketClient.ts`](./src/services/socketClient.ts), which shares one connection per endpoint and handles reconnects, resubscription and pausing.
- Keep new routes focused and incremental until the main marketplace flows land.
- See [docs/adding-page-routes.md](./docs/adding-page-routes.md) for how to register a new page, the file naming convention, and the recommended pattern for auth-protected routes.
- Non-technical contributors can edit marketing page copy without a local setup — see [docs/marketing-page-copy.md](./docs/marketing-page-copy.md).

### Folder structure

- `pages/`: Route-level components (each file maps to a route)
- `components/`: Reusable UI components and shared component logic
   - `components/common/`: Application-specific reusable components
   - `components/ui/`: Low-level UI primitives (from shadcn/ui or similar)
   - `components/home/`: Home/landing-page specific components
- `hooks/`: Custom React hooks
- `utils/` or `lib/`: Pure helper functions and utilities
- `constants/`: Application constants
- `contracts/`: Web3 contract ABIs and related logic
- `assets/`: Static assets (images, icons, etc.)

### Naming conventions

- **Components**: PascalCase (e.g., `CreatorCard.tsx`, `ConnectWalletButton.tsx`)
- **Hooks**: camelCase, prefixed with `use` (e.g., `useCopySuccessAnnouncement.ts`, `useNetworkMismatch.ts`)
- **Utilities/helpers**: camelCase (e.g., `formatNumber.ts`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `MAX_KEY_SUPPLY`)

### Components vs pages: decision guide

Use `pages/` when:

- The component is a top-level route or page entry point
- It represents a distinct URL path in the application

Use `components/` when:

- The component is reusable across multiple pages or routes
- It's a self-contained UI piece with a single responsibility
- It can be tested independently of route context

Keep components co-located in a page file only when:

- They are used exclusively within that single page
- They are small, helper components that don't make sense outside the page context
- Extracting them would add unnecessary indirection

## Good first issue guidance

Issues labeled `good first issue` should:

- have a narrow file scope
- include acceptance criteria
- avoid blockchain integration blockers
- be completable without hidden product context

## Questions

If something is unclear, open a documentation issue or ask in the repo before starting implementation.
..
