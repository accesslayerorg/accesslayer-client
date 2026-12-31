import { useState, type FocusEvent } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, Minus, Pause, Play, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTickerData } from '@/hooks/useTickerData';
import { useTickerSettings } from '@/hooks/useTickerSettings';
import {
	formatTickerChange,
	formatTickerPrice,
	getChangeDirection,
	type TickerItem,
} from '@/utils/ticker.utils';

export interface PriceTickerBarProps {
	className?: string;
}

const DIRECTION_STYLES = {
	up: 'text-emerald-400',
	down: 'text-rose-400',
	flat: 'text-white/60',
	unknown: 'text-white/40',
} as const;

const DIRECTION_LABEL = {
	up: 'up',
	down: 'down',
	flat: 'unchanged',
	unknown: 'change unknown',
} as const;

function TickerEntry({
	item,
	hidden = false,
}: {
	item: TickerItem;
	/** Duplicate copy used only to make the scroll loop seamless. */
	hidden?: boolean;
}) {
	const direction = getChangeDirection(item.change24h);
	const Icon =
		direction === 'up' ? ArrowUp : direction === 'down' ? ArrowDown : Minus;
	const change = formatTickerChange(item.change24h);

	return (
		<li
			className="flex shrink-0 items-center"
			aria-hidden={hidden || undefined}
			data-testid={hidden ? undefined : `ticker-item-${item.id}`}
		>
			<Link
				to={`/creator/${item.id}`}
				tabIndex={hidden ? -1 : undefined}
				className="inline-flex items-center gap-2 rounded px-2 py-1 font-mono text-xs text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
				aria-label={`${item.name} (${item.symbol}), ${formatTickerPrice(item.price)}, ${DIRECTION_LABEL[direction]} ${change} in 24 hours`}
			>
				<span className="font-semibold text-white">{item.symbol}</span>
				<span>{formatTickerPrice(item.price)}</span>
				<span
					className={cn(
						'inline-flex items-center gap-0.5',
						DIRECTION_STYLES[direction]
					)}
					data-direction={direction}
				>
					<Icon className="size-3" aria-hidden="true" />
					{change}
				</span>
			</Link>
		</li>
	);
}

/**
 * Slim, horizontally scrolling bar with prices and 24h changes for watched
 * and trending keys (#1483).
 *
 * - Scrolling pauses on hover, on keyboard focus and with the Pause button.
 * - Changes use an arrow and an explicit sign, so colour is never the only cue.
 * - With reduced motion the list is static and scrolls manually.
 * - When a refresh fails, the last values stay and are marked as stale.
 */
export default function PriceTickerBar({ className }: PriceTickerBarProps) {
	const hidden = useTickerSettings(state => state.hidden);
	const setHidden = useTickerSettings(state => state.setHidden);
	const reducedMotion = useReducedMotion();
	const { items, isStale, isLoading } = useTickerData();

	const [userPaused, setUserPaused] = useState(false);
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);

	if (hidden) return null;
	if (!isLoading && items.length === 0) return null;

	const animate = !reducedMotion && items.length > 0;
	const paused = userPaused || hovered || focused;

	const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
		if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
			setFocused(false);
		}
	};

	return (
		<section
			aria-label="Live key prices"
			data-testid="price-ticker-bar"
			data-stale={isStale || undefined}
			className={cn(
				'flex h-9 w-full items-center gap-2 border-b border-white/10 bg-slate-950/90 px-2 text-white backdrop-blur',
				className
			)}
		>
			<div
				className={cn(
					'relative min-w-0 flex-1',
					animate ? 'overflow-hidden' : 'overflow-x-auto'
				)}
				data-testid="price-ticker-viewport"
				onMouseEnter={() => setHovered(true)}
				onMouseLeave={() => setHovered(false)}
				onFocus={() => setFocused(true)}
				onBlur={handleBlur}
			>
				{isLoading && items.length === 0 ? (
					<p
						className="px-2 font-mono text-xs text-white/50"
						role="status"
					>
						Loading prices…
					</p>
				) : (
					<ul
						className={cn(
							'flex w-max items-center gap-4',
							animate && 'price-ticker-track'
						)}
						data-testid="price-ticker-track"
						data-animated={animate || undefined}
						data-paused={animate && paused ? true : undefined}
						style={
							animate
								? { animationPlayState: paused ? 'paused' : 'running' }
								: undefined
						}
					>
						{items.map(item => (
							<TickerEntry key={item.id} item={item} />
						))}
						{animate &&
							items.map(item => (
								<TickerEntry
									key={`dup-${item.id}`}
									item={item}
									hidden
								/>
							))}
					</ul>
				)}
			</div>

			{isStale && (
				<span
					className="shrink-0 rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-amber-300"
					data-testid="price-ticker-stale"
					title="Prices could not be refreshed. Showing the last known values."
				>
					Stale
				</span>
			)}

			{animate && (
				<button
					type="button"
					onClick={() => setUserPaused(value => !value)}
					aria-pressed={userPaused}
					aria-label={
						userPaused ? 'Resume price ticker' : 'Pause price ticker'
					}
					data-testid="price-ticker-pause"
					className="inline-flex size-7 shrink-0 items-center justify-center rounded text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
				>
					{userPaused ? (
						<Play className="size-3.5" aria-hidden="true" />
					) : (
						<Pause className="size-3.5" aria-hidden="true" />
					)}
				</button>
			)}

			<button
				type="button"
				onClick={() => setHidden(true)}
				aria-label="Hide price ticker"
				data-testid="price-ticker-hide"
				className="inline-flex size-7 shrink-0 items-center justify-center rounded text-white/50 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
			>
				<X className="size-3.5" aria-hidden="true" />
			</button>
		</section>
	);
}
