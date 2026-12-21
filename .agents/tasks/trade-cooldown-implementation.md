# Trade Cooldown Implementation - Issue #998

## Implementation Summary

### Files Created

1. **`src/hooks/useTradeCooldown.ts`**
   - New hook for live-updating cooldown countdown
   - Fetches cooldown status via `useTradeCooldownStatus`
   - Updates remaining seconds every second until expiration
   - Cleans up interval on unmount
   - Re-runs when wallet or key changes

2. **`src/components/common/CooldownBadge.tsx`**
   - New component for displaying mm:ss countdown
   - Shows Clock icon with styled badge
   - Tooltip explains cooldown policy and remaining time
   - Renders nothing when remainingSeconds <= 0

3. **`src/hooks/__tests__/useTradeCooldown.test.ts`**
   - Unit tests for the hook using fake timers
   - Tests cooldown state calculations
   - Tests interval cleanup
   - Tests recalculation on wallet change
   - Tests tooltip formatting

4. **`src/components/common/__tests__/CooldownBadge.test.tsx`**
   - Unit tests for the badge component
   - Tests mm:ss formatting
   - Tests visibility based on remaining seconds
   - Tests edge cases (1s, 60s, etc.)

### Files Modified

1. **`src/components/SwapPanel.tsx`**
   - Added `walletAddress` prop (optional)
   - Imported `useTradeCooldown` hook and `CooldownBadge` component
   - Integrated cooldown badge into header
   - Added cooldown check to button disabled state
   - Shows explanatory message when cooldown is active

## Acceptance Criteria Met

✅ **Countdown appears after a successful trade and ticks down each second**

- `useTradeCooldown` hook updates state every second via `setInterval`
- `CooldownBadge` displays mm:ss format and updates reactively

✅ **Swap button is disabled during the cooldown and enabled at zero**

- SwapPanel button disabled when `cooldown.isActive === true`
- Automatically re-enables when remaining reaches 0 (interval stops)

✅ **Keys with cooldown of 0 show no badge**

- `resolveActiveTradeCooldown` returns null for inactive cooldowns
- `CooldownBadge` renders nothing when remainingSeconds <= 0
- Badge doesn't appear in UI when no cooldown exists

✅ **Switching wallets recalculates the countdown for the new wallet**

- `useTradeCooldown` has `walletAddress` dependency
- Hook's useEffect re-runs when wallet changes
- Fetches new cooldown status via query key scoped to wallet

✅ **Interval is cleaned up on unmount (no leaked timers)**

- useEffect returns cleanup function that calls `clearInterval(interval)`
- Interval also stops when remaining seconds reach 0

✅ **Hook has unit tests using fake timers**

- Full test suite with `vi.useFakeTimers()`
- Tests initial state, countdown updates, expiration, cleanup, wallet changes
- Tests tooltip formatting with cooldown duration

## Integration Points

The implementation leverages existing infrastructure:

- **`useTradeCooldownStatus`** - Already queries the backend cooldown endpoint
- **`resolveActiveTradeCooldown`** - Already resolves active cooldowns with fallback support
- **`getCooldownRemainingSeconds`** - Already handles timestamp normalization
- **`formatTradeCooldownTooltip`** - Already formats tooltip text with duration
- **Tooltip component** - Uses existing radix-ui component

## How to Use

Pass the connected wallet address to SwapPanel:

```tsx
<SwapPanel
	balance={xlmBalance}
	isConnected={isConnected}
	amount={quantity}
	onAmountChange={setQuantity}
	creatorId={creatorId}
	walletAddress={connectedWallet}
/>
```

The cooldown automatically:

1. Appears as a badge with live countdown (mm:ss)
2. Disables the swap button
3. Shows a helpful tooltip on hover
4. Re-enables the button when countdown reaches zero
5. Recalculates when switching wallets
6. Cleans up timers on unmount
