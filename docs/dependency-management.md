# Dependency updates and audits

## Automated updates (Dependabot)

`.github/dependabot.yml` opens update pull requests against `dev` every Monday:

- **npm (pnpm)**: minor and patch updates are grouped into one PR for
  production dependencies and one for development dependencies. Major updates
  open as individual PRs so they can be reviewed on their own. Security updates
  open as soon as an advisory is published.
- **GitHub Actions**: all action updates are grouped. Dependabot updates the
  pinned commit SHA and its `# vX.Y.Z` comment together.

Dependabot updates `package.json` and `pnpm-lock.yaml` in the same commit.

## Frozen lockfile

CI installs with `pnpm install --frozen-lockfile`, which fails when
`package.json` and `pnpm-lock.yaml` disagree (lockfile drift).
`scripts/check-no-package-lock.sh` also fails if an npm or yarn lockfile is
committed. When you change dependencies locally, commit the updated
`pnpm-lock.yaml`.

## Audit gate

`node scripts/check-audit.mjs` runs in CI after install. It runs `pnpm audit`
and **fails on any high or critical advisory** that has no valid exception.

Run it locally the same way:

```bash
node scripts/check-audit.mjs
```

## Recording an exception

When an advisory cannot be fixed yet (no patched version, or the upgrade needs
more work), add it to `.github/audit-exceptions.json`:

```json
{
	"id": "GHSA-xxxx-xxxx-xxxx",
	"package": "some-package",
	"severity": "high",
	"reason": "Only reachable from the dev server; fixed upstream in 2.0, tracked in #1234.",
	"addedOn": "2026-12-21",
	"expiresOn": "2027-02-28"
}
```

Rules, enforced by the script:

- `id` is the GitHub advisory id from the audit output.
- `reason` explains why the risk is accepted and how it will be fixed.
- `addedOn` and `expiresOn` are `YYYY-MM-DD`. Keep expiries short (≤ 3 months).
- An **expired exception fails CI**: upgrade the dependency or renew the entry
  with a new reason.
- Exceptions that no longer match an advisory are reported so they can be
  removed.

The exceptions present when the gate was adopted are all transitive advisories
that existed on `dev` at that time. They expire on 2027-02-28 and should be
cleared by the Dependabot update PRs.
