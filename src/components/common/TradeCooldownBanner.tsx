import React from 'react';
import { Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
	formatCooldownClock,
	formatTradeCooldownTooltip,
} from '@/utils/tradeCooldown.utils';

export interface TradeCooldownBannerProps {
	/** Seconds left in the cooldown; the banner renders nothing at 0. */
	remainingSeconds: number;
	/** The key's cooldown policy in seconds, when known. */
	cooldownDurationSeconds?: number | null;
	className?: string;
}

/**
 * Banner on the key trade panel while the connected wallet is inside the
 * per-wallet trade cooldown window (#1653).
 *
 * Shows the time left as an `MM:SS` clock (`H:MM:SS` past an hour) and why
 * buying and selling are paused. The parent drives `remainingSeconds` from a
 * one-second tick, so the banner removes itself the moment it reaches zero.
 */
export const TradeCooldownBanner: React.FC<TradeCooldownBannerProps> = ({
	remainingSeconds,
	cooldownDurationSeconds,
	className,
}) => {
	if (remainingSeconds <= 0) return null;

	const clock = formatCooldownClock(remainingSeconds);

	return (
		<div
			data-testid="trade-cooldown-banner"
			className={cn(
				'flex w-full items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100',
				className
			)}
		>
			<Timer
				className="mt-0.5 size-4 shrink-0 text-amber-300"
				aria-hidden="true"
			/>
			<div className="min-w-0 flex-1">
				{/* Only this static line is announced; the ticking text below
				    would otherwise interrupt screen readers every second. */}
				<p role="status" className="font-semibold text-amber-200">
					Trade cooldown active. Buying and selling are paused.
				</p>
				<p
					className="text-xs text-amber-100/80"
					data-testid="trade-cooldown-banner-reason"
				>
					{formatTradeCooldownTooltip(
						remainingSeconds,
						cooldownDurationSeconds
					)}
				</p>
			</div>
			<span
				data-testid="trade-cooldown-banner-clock"
				className="shrink-0 font-mono text-base font-bold tabular-nums text-amber-200"
			>
				<span className="sr-only">Time remaining </span>
				{clock}
			</span>
		</div>
	);
};

export default TradeCooldownBanner;
