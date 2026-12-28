# Unused-code checker (knip)

The client uses [knip](https://knip.dev) to find files, exports and dependencies
that nothing uses, so dead code does not pile up again (#1561). The configuration
lives in [`knip.jsonc`](../knip.jsonc).

## Running it

```bash
pnpm knip            # full report: files, dependencies, exports, types
pnpm knip --include files,dependencies,devDependencies   # just the CI-blocking kinds
pnpm knip --fix --include files   # let knip delete the unused files it found
```

knip follows imports from the real entry points. Its Vite, Vitest, ESLint and
TypeScript plugins already treat `src/main.tsx` (through `index.html`), every
`*.test.ts(x)` file and the tool configs as entry points, so a module that is only
imported by a test counts as used.

## What CI does

The `Unused code (knip)` step in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
runs `pnpm knip:ci`, which wraps knip in
[`scripts/knip-ci.sh`](../scripts/knip-ci.sh):

| Finding                                                                             | Before `KNIP_ENFORCE_FROM` | From `KNIP_ENFORCE_FROM` on |
| ----------------------------------------------------------------------------------- | -------------------------- | --------------------------- |
| Unused files, unused or unlisted dependencies, unresolved imports, unknown binaries | Warning, step passes       | Step fails                  |
| Unused exports, exported types, duplicate exports, enum members                     | Listed in the log          | Listed in the log           |

`KNIP_ENFORCE_FROM` is set in the workflow (currently `2027-01-15`). To change the
date, edit that one line. Exports and types stay report-only because there are
several hundred of them and many are a module's intended public surface; switch
their entries in the `rules` block of `knip.jsonc` to `"error"` once that backlog is
cleaned up.

## When knip flags something you still need

First check that the finding is real. Most reports mean the code really is dead:
delete it in its own commit, run `pnpm lint`, `pnpm build` and the related tests,
and say in the PR description what you removed.

If the code is needed but nothing imports it, allowlist it in `knip.jsonc` with a
comment that says why. Use the narrowest option that fits:

| Situation                                                                                    | Where to allowlist it                 |
| -------------------------------------------------------------------------------------------- | ------------------------------------- |
| Loaded by URL or by a tool at runtime (service worker, `public/` asset, CLI plugin)          | `entry`                               |
| A finished component or page that is waiting to be mounted on a route                        | `entry`, in the feature UI list       |
| Generated output, such as `src/types/contracts/` from `pnpm typechain`                       | `ignore`                              |
| A package used only through a CLI flag or config string (for example `@typechain/ethers-v6`) | `ignoreDependencies`                  |
| An export that is part of a module's public API on purpose                                   | add `/** @public */` above the export |

Entries in `entry` are treated as roots, so whatever they import also counts as
used. Remove the allowlist line in the same PR that wires the file in or deletes it.

Do not silence a finding by adding a dummy import, and do not widen `ignore` to a
whole folder to make CI pass.

## Feature UI waiting for a route

Several components and pages were merged for tracked issues but are not mounted on
any route yet (for example `ScreenerPage`, `BacktestPage` and the collections pages).
They are listed together in `knip.jsonc` so they stay visible. When you wire one in,
delete its line; if a feature is dropped, delete the file and its line together.
