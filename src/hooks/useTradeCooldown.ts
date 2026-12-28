import { useEffect, useState } from 'react';
import {
	useTradeCooldownStatus,
	resolveActiveTradeCooldown,
} from '@/hooks/useTradeCooldownStatus';
import {
	getCooldownRemainingSeconds,
	formatTradeCooldownTooltip,
	type ActiveTradeCooldown,
} from '@/utils/tradeCooldown.utils';

/**
 * Live countdown state for a trade cooldown.
 */
export interface TradeCooldownState {
	/** Whether a cooldown is currently active. */
	isActive: boolean;
	/** Remaining seconds in the cooldown (0 when no cooldown). */
	remainingSeconds: number;
	/** The active cooldown details, or null. */
	cooldown: ActiveTradeCooldown | null;
	/** Tooltip text explaining the cooldown. */
	tooltipText: string;
}

/**
 * Hook for a live-updating trade cooldown countdown on a creator key (#998).
 *
 * Fetches the trade cooldown status for the given key and wallet, then
 * updates the remaining seconds every second until the cooldown expires.
 * When no cooldown is configured (cooldownDurationSeconds is 0 or null),
 * renders nothing. Automatically re-runs when the wallet or key changes.
 */
export function useTradeCooldown(
	keyId: string,
	walletAddress?: string | null
): TradeCooldownState {
	const cooldownQuery = useTradeCooldownStatus(keyId, walletAddress);
	const [remainingSeconds, setRemainingSeconds] = useState(0);

	// Resolve the active cooldown, falling back to null when no data or no future timestamp.
	const activeCooldown = resolveActiveTradeCooldown(cooldownQuery.data);

	// Update remaining seconds on mount and whenever the cooldown changes.
	useEffect(() => {
		if (!activeCooldown) {
			setRemainingSeconds(0);
			return;
		}

		// Set initial remaining seconds
		setRemainingSeconds(getCooldownRemainingSeconds(activeCooldown));

		// Update every second
		const interval = setInterval(() => {
			const remaining = getCooldownRemainingSeconds(activeCooldown);
			setRemainingSeconds(remaining);

			// Stop polling once cooldown expires (remaining <= 0)
			if (remaining <= 0) {
				clearInterval(interval);
			}
		}, 1000);

		return () => clearInterval(interval);
	}, [activeCooldown]);

	const isActive = activeCooldown !== null && remainingSeconds > 0;

	return {
		isActive,
		remainingSeconds,
		cooldown: activeCooldown,
		tooltipText: formatTradeCooldownTooltip(
			remainingSeconds,
			activeCooldown?.cooldownDurationSeconds
		),
	};
}
