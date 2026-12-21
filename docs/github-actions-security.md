# GitHub Actions security rules

These rules apply to every file in `.github/workflows/` (#1608).
`node scripts/check-pinned-actions.mjs` enforces the first three in CI.

1. **Pin every action to a full commit SHA.** Tags such as `@v4` can be moved
   to different code; a 40-character SHA cannot.
2. **Comment each pin with its version**, for example
   `uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0`.
   Dependabot (`github-actions` ecosystem) keeps the SHA and comment current.
3. **Declare least-privilege `permissions`** at the top of every workflow, and
   narrow them further per job. Default to `contents: read`; add a write scope
   only for the job that needs it. Use `permissions: {}` when a workflow needs
   no repository access beyond the scopes its job requests.
4. **Fork pull requests never see secrets.**
   - Use `pull_request` for anything that builds or runs PR code. Fork runs get
     a read-only token and no secrets.
   - `pull_request_target` runs with the base repository's token. Only use it
     for API-only automation (labels, comments) and **never** check out or run
     code from the pull request in it.
5. **Do not interpolate untrusted input into `run:`.** Pass values such as PR
   titles or branch names through `env:` and quote them in the script.

## Pinning a new action

```bash
gh api repos/OWNER/REPO/commits/vX.Y.Z -q .sha
```

Use the returned SHA and add `# vX.Y.Z` after it.

## Current workflows

| Workflow              | Trigger                | Permissions                                                         |
| --------------------- | ---------------------- | ------------------------------------------------------------------- |
| `ci.yml`              | `push`, `pull_request` | `contents: read`                                                    |
| `malware-scan.yml`    | `pull_request`         | `contents: read`, `pull-requests: write`                            |
| `pr-target-check.yml` | `pull_request_target`  | none at workflow level; job has `pull-requests: write`, no checkout |
