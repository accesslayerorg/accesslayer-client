import React, { useEffect, useMemo, useState } from 'react';
import {
	ResponsiveContainer,
	ComposedChart,
	Line,
	Bar,
	BarChart,
	XAxis,
	YAxis,
	Tooltip,
	CartesianGrid,
} from 'recharts';
import Skeleton from '@/components/ui/skeleton';
import {
	fetchKeyPriceHistory,
	PRICE_HISTORY_RANGES,
	type PriceHistoryPoint,
	type PriceHistoryRange,
} from '@/services/keyPriceHistory.service';

export interface KeyPriceChartProps {
	keyId: string;
	className?: string;
}

export type ChartMode = 'line' | 'candlestick';

export const KeyPriceChart: React.FC<KeyPriceChartProps> = ({
	keyId,
	className,
}) => {
	const [range, setRange] = useState<PriceHistoryRange>('24H');
	const [mode, setMode] = useState<ChartMode>('line');
	const [showTwap, setShowTwap] = useState<boolean>(true);
	const [points, setPoints] = useState<PriceHistoryPoint[]>([]);
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const controller = new AbortController();
		setIsLoading(true);
		setError(null);

		fetchKeyPriceHistory(keyId, range, controller.signal)
			.then(res => {
				setPoints(res.points ?? []);
			})
			.catch((err: unknown) => {
				if (controller.signal.aborted) return;
				setError(
					err instanceof Error ? err.message : 'Failed to load price history'
				);
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					setIsLoading(false);
				}
			});

		return () => {
			controller.abort();
		};
	}, [keyId, range]);

	const chartData = useMemo(
		() =>
			points.map(p => ({
				...p,
				candleRange: [p.low, p.high] as [number, number],
			})),
		[points]
	);

	return (
		<section
			aria-label="Key price chart"
			className={className ?? 'rounded-xl border p-4 space-y-3'}
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setMode('line')}
						aria-pressed={mode === 'line'}
						className={`rounded px-2.5 py-1 text-xs font-medium border ${
							mode === 'line' ? 'bg-primary text-primary-foreground' : ''
						}`}
					>
						Line
					</button>
					<button
						type="button"
						onClick={() => setMode('candlestick')}
						aria-pressed={mode === 'candlestick'}
						className={`rounded px-2.5 py-1 text-xs font-medium border ${
							mode === 'candlestick' ? 'bg-primary text-primary-foreground' : ''
						}`}
					>
						Candlestick
					</button>
					<label className="ml-2 flex items-center gap-1.5 text-xs">
						<input
							type="checkbox"
							checked={showTwap}
							onChange={e => setShowTwap(e.target.checked)}
						/>
						TWAP overlay
					</label>
				</div>

				<div className="flex items-center gap-1" role="group" aria-label="Time range">
					{PRICE_HISTORY_RANGES.map(r => (
						<button
							key={r}
							type="button"
							onClick={() => setRange(r)}
							aria-pressed={range === r}
							className={`rounded px-2 py-1 text-xs font-medium border ${
								range === r ? 'bg-primary text-primary-foreground' : ''
							}`}
						>
							{r}
						</button>
					))}
				</div>
			</div>

			{isLoading ? (
				<div data-testid="key-price-chart-skeleton" className="space-y-2">
					<Skeleton className="h-56 w-full" />
					<Skeleton className="h-20 w-full" />
				</div>
			) : error ? (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			) : (
				<div className="space-y-2">
					<div className="h-56 w-full">
						<ResponsiveContainer width="100%" height="100%">
							<ComposedChart data={chartData} syncId={`key-price-${keyId}`}>
								<CartesianGrid strokeDasharray="3 3" opacity={0.2} />
								<XAxis dataKey="timestamp" hide />
								<YAxis domain={['auto', 'auto']} width={56} />
								<Tooltip />
								{mode === 'line' ? (
									<Line
										type="monotone"
										dataKey="close"
										name="Price"
										stroke="#fbbf24"
										dot={false}
										isAnimationActive={false}
									/>
								) : (
									<Bar
										dataKey="candleRange"
										name="Price (Low-High)"
										fill="#34d399"
										isAnimationActive={false}
									/>
								)}
								<Line
									type="monotone"
									dataKey="twap"
									name="TWAP"
									stroke="#60a5fa"
									strokeDasharray="4 4"
									dot={false}
									hide={!showTwap}
									isAnimationActive={false}
								/>
							</ComposedChart>
						</ResponsiveContainer>
					</div>

					<div className="h-20 w-full" aria-label="Volume bar chart">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart data={chartData} syncId={`key-price-${keyId}`}>
								<XAxis dataKey="timestamp" />
								<YAxis width={56} />
								<Tooltip />
								<Bar
									dataKey="volume"
									name="Volume"
									fill="#818cf8"
									isAnimationActive={false}
								/>
							</BarChart>
						</ResponsiveContainer>
					</div>
				</div>
			)}
		</section>
	);
};
