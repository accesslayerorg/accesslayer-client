import React from 'react';
import { Clock } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface CooldownBadgeProps {
	/** Remaining cooldown in seconds. */
	remainingSeconds: number;
	/** Tooltip text explaining the cooldown. */
	tooltipText: string;
}

/**
 * Countdown badge for a live-updating trade cooldown (#998).
 *
 * Displays mm:ss format with a clock icon and shows a tooltip explaining
 * the cooldown policy. Renders nothing when remainingSeconds is 0 or less.
 */
const CooldownBadge: React.FC<CooldownBadgeProps> = ({
	remainingSeconds,
	tooltipText,
}) => {
	if (remainingSeconds <= 0) {
		return null;
	}

	const minutes = Math.floor(remainingSeconds / 60);
	const seconds = remainingSeconds % 60;
	const display = `${minutes}:${String(seconds).padStart(2, '0')}`;

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<div
					className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 px-2 py-1 text-xs font-medium text-amber-300 border border-amber-500/30"
					data-testid="cooldown-badge"
				>
					<Clock className="size-3.5 shrink-0" />
					<span data-testid="cooldown-timer">{display}</span>
				</div>
			</TooltipTrigger>
			<TooltipContent side="top" className="max-w-xs text-xs">
				{tooltipText}
			</TooltipContent>
		</Tooltip>
	);
};

export default CooldownBadge;
