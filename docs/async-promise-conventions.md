# Async and Promise Handling Conventions

> Issue #1537 — Type-aware ESLint checks catch promises that are dropped or
> passed where a synchronous callback is expected. This guide explains how to
> handle asynchronous work so every rejection reaches the user or the logger.

## Linting setup

- Type-aware linting uses [`tsconfig.eslint.json`](../tsconfig.eslint.json),
  which extends `tsconfig.app.json` and includes `src`, `vite.config.ts`, and
  `vitest.config.ts`.
- [`eslint.config.js`](../eslint.config.js) enables two rules as errors:
   - `@typescript-eslint/no-floating-promises`
   - `@typescript-eslint/no-misused-promises`
- `pnpm lint` runs these rules for all TypeScript files. CI runs `pnpm lint` on
  every pull request, so both rules are enforced there.
- The existing non-type-aware `recommended` config stays in place to keep lint
  time reasonable. Adding the full `recommendedTypeChecked` set is out of scope
  until its remaining findings are fixed.

## Rules of thumb

1. **User actions must show feedback.** Wrap event handlers and mutation calls
   in `try/catch` and call `showToast.error(...)` (for transaction or wallet
   failures, use `getSignatureErrorMessage(error)` where a signature/cancel
   message is appropriate). Keep the dialog open on failure so the user can
   retry.
2. **Background work must log failures.** Use `runAsyncTask` from
   `@/utils/async.utils` for fire-and-forget tasks and for async callbacks
   whose prop or DOM handler expects a `void` return:
   ```ts
   import { runAsyncTask } from '@/utils/async.utils';

   onClick={() => runAsyncTask(() => handleClaim(), 'Failed to claim rewards')}
   ```
   `runAsyncTask` catches both synchronous throws and rejected promises and
   logs them through `logger.error`.
3. **Do not pass an `async` function directly to `onClick`, `onSubmit`,
   `onConfirm`, or other void-returning props.** Use a synchronous wrapper:
   ```ts
   onSubmit={event => {
     void handleSubmit(event);
   }}
   ```
   This is safe when the handler already catches and reports errors. If it
   does not, wrap it with `runAsyncTask` or add `try/catch` feedback.
4. **`setTimeout` and `setInterval` take synchronous callbacks.** Wrap async
   work in an async IIFE with `void` and a `try/catch` that logs with
   `logger.error`; never pass `async () => { ... }` directly.
5. **`void` is for promises whose errors are already handled.** Use `void` for
   `queryClient.invalidateQueries(...)`, `navigate(...)`, and promises backed
   by React Query state or an explicit `try/catch`. Do not use `void` to hide
   an unhandled rejection.
6. **Avoid blanket disables.** Do not add file-level or global ESLint disables
   for promise rules. Fix the call site instead. A narrow, justified
   `eslint-disable-next-line` is acceptable only when the pattern is required
   by an external API and logging is still present.
7. **Wallet and transaction paths are highest priority.** Transaction
   confirmations, wallet signing, allowance checks, pending transaction
   polling, and balance/holdings invalidations must keep user feedback and
   logging intact. A failed poll or rejected signature must never stop the
   remaining UI from working.

## Examples from wallet and transaction code

- `src/hooks/usePendingTransactionPoller.ts` wraps each poll tick, catches
  Horizon failures, and logs them with context while the interval continues.
- `src/components/common/TradeDialog.tsx` and confirmation modals catch
  signature/transaction errors, show an error toast, and reset submitting
  state.
- `src/hooks/useWallet.ts` marks cache invalidations with `void`; React Query
  owns their error state and the surrounding mutation reports failures.

## Verification

```bash
pnpm lint
pnpm format:check
pnpm build
pnpm test
```

Record the measured `pnpm lint` time in PRs that change lint configuration or
broadly touch async code.
