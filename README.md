![Access Layer Client](./accesslayer-client.png)

# Access Layer Client

This repository contains the frontend for Access Layer, a Stellar-native creator keys marketplace where fans buy access keys tied to creators and unlock perks defined by those creators.

## Purpose

The client is responsible for:

- creator and fan onboarding
- wallet connection and transaction prompts
- marketplace browsing and creator profiles
- buying and selling creator keys
- gated access to creator perks and content

## Tech

- Vite
- React
- TypeScript
- Tailwind CSS

## Current state

- the root app renders a branded landing page
- frontend infrastructure is in place for future marketplace routes
- older template-era code still needs to be replaced with Stellar-specific flows

## Keyboard shortcuts

- `Ctrl/Cmd + Alt + R` refreshes creator list data from the marketplace
  page. The shortcut is ignored while focus is inside text inputs,
  textareas, selects, or editable text regions.
- `T` opens the trade panel from the creator profile page. The shortcut is
  ignored while focus is inside text inputs, textareas, selects, or
  editable text regions.

## Local setup

Use Node.js `24.13.3` and pnpm `10.6.5`. The repository pins Node.js in `.nvmrc`, enforces the same version through `package.json`, and enables strict engine checks in `.npmrc`.

```bash
nvm install
nvm use
corepack enable
pnpm install
pnpm dev
```

## Environment variables

See [docs/environment-variables.md](./docs/environment-variables.md).

## Verification

```bash
pnpm lint
pnpm build
```

## Open source workflow

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) before starting work.
- Browse the maintainer issue inventory in [docs/open-source/issue-backlog.md](./docs/open-source/issue-backlog.md).
- Use the issue templates in [`.github/ISSUE_TEMPLATE`](./.github/ISSUE_TEMPLATE).
- Review [SECURITY.md](./SECURITY.md) before reporting vulnerabilities.
