import { useId, useMemo } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
	formatHolderScore,
	getLast20RatingHistory,
	getRatingTrendSummary,
	type RatingHistoryPoint,
} from '@/utils/holderReputation.utils';

export interface RatingHistorySparklineProps {
	history: ReadonlyArray<RatingHistoryPoint>;
	width?: number;
	height?: number;
	className?: string;
}

const TREND_STYLES = {
	up: {
		stroke: '#34d399',
		badgeClass: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
		Icon: TrendingUp,
	},
	down: {
		stroke: '#fb7185',
		badgeClass: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
		Icon: TrendingDown,
	},
	flat: {
		stroke: '#fbbf24',
		badgeClass: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
		Icon: Minus,
	},
} as const;

/**
 * Sparkline visualizing the weighted reputation score trend across
 * the last 20 rating submissions (#1672).
 */
export function RatingHistorySparkline({
	history,
	width = 320,
	height = 88,
	className,
}: RatingHistorySparklineProps) {
	const gradientId = useId();

	const points = useMemo(() => getLast20RatingHistory(history), [history]);
	const trend = useMemo(() => getRatingTrendSummary(points), [points]);

	if (points.length === 0) {
		return (
			<div
				className={cn(
					'flex h-full min-h-[140px] flex-col justify-between rounded-xl border border-white/10 bg-white/[0.02] p-4',
					className
				)}
				data-testid="rating-history-sparkline-empty"
			>
				<span className="text-xs font-semibold uppercase tracking-wider text-white/50">
					Rating History
				</span>
				<p className="text-sm text-white/45">
					No rating history yet. Submit the first holder rating to start the
					trend.
				</p>
			</div>
		);
	}

	const { stroke, badgeClass, Icon } = TREND_STYLES[trend.direction];
	const paddingX = 8;
	const paddingY = 10;
	const innerWidth = width - paddingX * 2;
	const innerHeight = height - paddingY * 2;

	const scores = points.map(point => point.score);
	const minScore = Math.min(...scores);
	const maxScore = Math.max(...scores);
	const span = maxScore - minScore;

	const coordinates = points.map((point, index) => {
		const x =
			points.length === 1
				? width / 2
				: paddingX + (index / (points.length - 1)) * innerWidth;
		const y =
			span === 0
				? height / 2
				: paddingY + (1 - (point.score - minScore) / span) * innerHeight;
		return {
			x: Math.round(x * 10) / 10,
			y: Math.round(y * 10) / 10,
			point,
		};
	});

	const linePath = coordinates
		.map((coord, index) => `${index === 0 ? 'M' : 'L'}${coord.x} ${coord.y}`)
		.join(' ');

	const areaPath =
		coordinates.length >= 2
			? `${linePath} L${coordinates[coordinates.length - 1].x} ${height - paddingY} L${coordinates[0].x} ${height - paddingY} Z`
			: '';

	const formattedDelta =
		trend.delta > 0
			? `+${formatHolderScore(trend.delta)}`
			: trend.delta < 0
				? `-${formatHolderScore(Math.abs(trend.delta))}`
				: '0';

	const ariaLabel = `Rating history sparkline across last ${points.length} ${points.length === 1 ? 'rating' : 'ratings'}: ${formatHolderScore(trend.firstScore)} to ${formatHolderScore(trend.latestScore)} (${formattedDelta} pts)`;

	return (
		<div
			className={cn(
				'flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.02] p-4',
				className
			)}
			data-testid="rating-history-sparkline-card"
		>
			<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wider text-white/50">
						Rating History
					</p>
					<p className="text-xs text-white/40">
						Last {points.length} {points.length === 1 ? 'rating' : 'ratings'}
					</p>
				</div>

				<span
					data-testid="rating-history-trend-badge"
					data-trend={trend.direction}
					className={cn(
						'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums',
						badgeClass
					)}
				>
					<Icon className="size-3.5" aria-hidden="true" />
					{formattedDelta} pts
				</span>
			</div>

			<svg
				width="100%"
				height={height}
				viewBox={`0 0 ${width} ${height}`}
				preserveAspectRatio="none"
				className="block w-full overflow-visible"
				role="img"
				aria-label={ariaLabel}
				data-testid="rating-history-sparkline"
				data-trend={trend.direction}
				data-point-count={points.length}
			>
				<title>{ariaLabel}</title>
				<defs>
					<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
						<stop offset="100%" stopColor={stroke} stopOpacity={0} />
					</linearGradient>
				</defs>

				{areaPath && (
					<path
						d={areaPath}
						fill={`url(#${gradientId})`}
						data-testid="rating-history-sparkline-area"
					/>
				)}

				{coordinates.length >= 2 && (
					<path
						d={linePath}
						fill="none"
						stroke={stroke}
						strokeWidth={2}
						strokeLinecap="round"
						strokeLinejoin="round"
						data-testid="rating-history-sparkline-path"
					/>
				)}

				{coordinates.map((coord, idx) => (
					<circle
						key={coord.point.ratingId ?? `${coord.point.timestamp}-${idx}`}
						cx={coord.x}
						cy={coord.y}
						r={
							idx === coordinates.length - 1 || coordinates.length === 1
								? 3.5
								: 2
						}
						fill={stroke}
						opacity={
							idx === coordinates.length - 1 || coordinates.length === 1
								? 1
								: 0.75
						}
						data-testid="rating-sparkline-point"
						data-score={coord.point.score}
						data-timestamp={coord.point.timestamp}
					/>
				))}
			</svg>

			<div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-white/45">
				<span>Start: {formatHolderScore(trend.firstScore)}</span>
				<span>Latest: {formatHolderScore(trend.latestScore)}</span>
			</div>
		</div>
	);
}

export default RatingHistorySparkline;
