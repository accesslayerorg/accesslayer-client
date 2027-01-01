# Trade Cooldown Implementation Guide (#998)

## Overview

This implementation adds a live-updating trade cooldown countdown indicator to the SwapPanel component. When a user trades a key with an active cooldown, they'll see:

1. A mm:ss countdown badge in the panel header
2. A disabled swap button during the cooldown
3. Explanatory tooltip on hover
4. Automatic re-enabling when the cooldown expires

## Key Components

### `useTradeCooldown` Hook

**Location:** `src/hooks/useTradeCooldown.ts`

A custom React hook that manages the live countdown state.

```typescript
const cooldown = useTradeCooldown(keyId, walletAddress);

// Returns:
// {
//   isActive: boolean,
//   remainingSeconds: number,
//   cooldown: ActiveTradeCooldown | null,
//   tooltipText: string
// }
```

**Features:**

- Automatically fetches cooldown status from the backend
- Updates remaining seconds every second
- Stops polling when cooldown expires
- Cleans up intervals on unmount
- Recalculates when wallet changes

### `CooldownBadge` Component

**Location:** `src/components/common/CooldownBadge.tsx`

A visual badge that displays the countdown in mm:ss format.

```typescript
<CooldownBadge
  remainingSeconds={120}
  tooltipText="You can trade this key again in 2m 00s..."
/>
```

**Features:**

- Displays mm:ss countdown
- Shows clock icon
- Includes explanatory tooltip on hover
- Renders nothing when cooldown is inactive

### SwapPanel Integration

**Location:** `src/components/SwapPanel.tsx`

The SwapPanel component now accepts an optional `walletAddress` prop and integrates the cooldown:

```typescript
<SwapPanel
  balance={xlmBalance}
  isConnected={true}
  amount={quantity}
  onAmountChange={setQuantity}
  creatorId={creatorId}
  walletAddress={connectedWallet}  // New prop
/>
```

**Changes:**

- Badge displayed in header when cooldown is active
- Button disabled when `cooldown.isActive === true`
- Explanatory message shown below button
- Automatic re-enabling when countdown reaches zero

## API Contract

The implementation assumes the backend provides:

```typescript
GET /keys/{keyId}/trade-cooldown
Response:
{
  nextBuyAllowedAt: "2024-01-15T10:30:00Z" or timestamp,
  cooldownDurationSeconds: 300  // Creator-configured policy
}
```

This endpoint is already implemented via `courseService.getTradeCooldownStatus(keyId)`.

## Testing

### Unit Tests

**Hook tests:** `src/hooks/__tests__/useTradeCooldown.test.ts`

- Fake timers for interval testing
- Tests countdown updates every second
- Tests cleanup on unmount
- Tests wallet change recalculation

**Component tests:** `src/components/common/__tests__/CooldownBadge.test.tsx`

- Tests mm:ss formatting
- Tests visibility toggle
- Tests edge cases (1s, 60s, etc.)

**Integration tests:** `src/components/__tests__/SwapPanel.oracle.test.tsx`

- Already passes with new optional `walletAddress` prop

Run tests:

```bash
pnpm test                    # Run all tests
pnpm test useTradeCooldown   # Run hook tests
pnpm test CooldownBadge      # Run component tests
```

## Edge Cases Handled

1. **No cooldown configured** - Badge doesn't appear, button stays enabled
2. **Cooldown expires** - Interval stops, state updates, button re-enables
3. **Wallet switch** - Hook refetches cooldown for new wallet
4. **Page reload** - Cooldown status fetched fresh from backend
5. **Component unmount** - Interval cleaned up, no memory leaks
6. **Multiple wallets** - Query cache scoped per wallet

## Performance Considerations

- Interval stops when countdown reaches 0 (doesn't waste cycles)
- Query cache staleTime: 15 seconds (reasonable for trade windows)
- Tooltip content memoized via hook return
- Badge only renders when active (conditional rendering)

## Backwards Compatibility

- `walletAddress` prop is optional on SwapPanel
- Existing code without walletAddress will work (no cooldown shown)
- No breaking changes to API or component interfaces
- All new code is feature-flagged by prop presence

## Usage Example

In a key detail page or trade dialog:

```typescript
import SwapPanel from '@/components/SwapPanel';

export function TradeSection() {
  const [quantity, setQuantity] = useState(0);
  const { address: walletAddress } = useAccount();

  return (
    <SwapPanel
      balance={balance}
      isConnected={isConnected}
      amount={quantity}
      onAmountChange={setQuantity}
      creatorId={creatorId}
      walletAddress={walletAddress}  // Pass connected wallet
    />
  );
}
```

## Future Enhancements

1. Toast notification when cooldown expires
2. Sound effect for expiration
3. Persistent countdown across page navigation
4. Analytics tracking for cooldown blocks
5. Creator dashboard insights on cooldown impact
