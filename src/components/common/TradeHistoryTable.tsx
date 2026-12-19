// src/components/common/TradeHistoryTable.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, ClockIcon, Copy, Check, ExternalLink, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EmptyState from '@/components/common/EmptyState';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/utils/time.utils';
import type { Trade } from '@/services/tradeHistory.service';
import { useTradeHistory } from '@/hooks/useWallet';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import { buildStellarExpertTxUrl } from '@/constants/stellar';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import { env } from '@/utils/env.utils';
import { logger } from '@/utils/logger';
import { VirtualList } from '@/components/common/VirtualList';

const COPY_TOOLTIP_RESET_MS = 2_000;
const LIVE_FEED_MAX_ENTRIES = 50;

type LiveTrade = Trade & { wallet: string };

interface TradeHistoryTableProps {
	/** Connected wallet address used as the query key. */
	walletAddress: string;
	/**
	 * When true, the next page loads automatically from an intersection
	 * sentinel at the bottom of the list (cursor-based infinite scroll #921).
	 * The Load More button remains as a manual fallback for environments
	 * without IntersectionObserver.
	 */
	infiniteScroll?: boolean;
	/**
	 * Optional WebSocket URL. When provided, live swap events are streamed and
	 * prepended to the feed (capped at 50 entries, newest first).
	 */
	wsUrl?: string;
	/** Optional key identifier used to filter live events. */
	keyId?: string;
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function totalCost(trade: Trade): string {
	return (trade.quantity * trade.pricePerKey).toFixed(4);
}

function truncateWallet(address: string): string {
	if (address.length <= 12) return address;
	return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * Merges a new live entry into the feed. Newest first, de-duplicated by id,
 * capped at LIVE_FEED_MAX_ENTRIES (oldest entries pruned from the tail).
 */
function mergeLiveEntry(feed: LiveTrade[], entry: LiveTrade): LiveTrade[] {
	const filtered = feed.filter(t => t.id !== entry.id);
	const next = [entry, ...filtered];
	return next.length > LIVE_FEED_MAX_ENTRIES
		? next.slice(0, LIVE_FEED_MAX_ENTRIES)
		: next;
}

function parseLiveSwap(raw: unknown): LiveTrade | null {
	if (!raw || typeof raw !== 'object') return null;
	const m = raw as Record<string, unknown>;
	const direction = m.tradeType ?? m.direction ?? m.side;
	const tradeType: Trade['tradeType'] | null =
		direction === 'Buy' || direction === 'buy'
			? 'Buy'
			: direction === 'Sell' || direction === 'sell'
				? 'Sell'
				: null;
	if (!tradeType || typeof m.id !== 'string') return null;
	const quantity = Number(m.quantity ?? m.amount);
	const pricePerKey = Number(m.pricePerKey ?? m.price);
	if (!Number.isFinite(quantity) || !Number.isFinite(pricePerKey)) return null;
	const timestamp = typeof m.timestamp === 'string' || typeof m.timestamp === 'number'
		? m.timestamp
		: Date.now();
	return {
		id: m.id,
		tradeType,
		quantity,
		pricePerKey,
		timestamp,
		wallet: typeof m.wallet === 'string' ? m.wallet : (typeof m.walletAddress === 'string' ? m.walletAddress : ''),
		keyName: typeof m.keyName === 'string' ? m.keyName : '',
		transactionHash: typeof m.transactionHash === 'string' ? m.transactionHash : null,
	} as LiveTrade;
}

function TradeTypePill({ type }: { type: Trade['tradeType'] }) {
	const isBuy = type === 'Buy';
	return (
		<span
			data-testid="direction-chip"
			data-direction={type.toLowerCase()}
			className={cn(
				'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
				isBuy
					? 'bg-emerald-500/10 text-emerald-400'
					: 'bg-rose-500/10 text-rose-400'
			)}
		>
			{isBuy ? (
				<ArrowUpRight className="size-3" aria-hidden="true" />
			) : (
				<ArrowDownRight className="size-3" aria-hidden="true" />
			)}
			{type}
		</span>
	);
}

// ─── transaction hash actions ──────────────────────────────────────────────────

function TradeHashActions({
	transactionHash,
}: {
	transactionHash: string | null;
}) {
	const [copied, setCopied] = useState(false);

	if (!transactionHash) {
		return (
			<div className="flex items-center gap-1">
				<span className="text-[10px] font-bold uppercase tracking-widest text-white/20">
					N/A
				</span>
				<button
					type="button"
					disabled
					aria-label="Copy transaction hash unavailable"
					className="inline-flex size-7 cursor-not-allowed items-center justify-center rounded-md text-white/15"
				>
					<Copy className="size-3.5" aria-hidden="true" />
				</button>
				<button
					type="button"
					disabled
					aria-label="View on block explorer unavailable"
					className="inline-flex size-7 cursor-not-allowed items-center justify-center rounded-md text-white/15"
				>
					<ExternalLink className="size-3.5" aria-hidden="true" />
				</button>
			</div>
		);
	}

	const explorerUrl = buildStellarExpertTxUrl(
		transactionHash,
		env.VITE_STELLAR_NETWORK
	);

	const handleCopy = async () => {
		try {
			await copyTextToClipboard(transactionHash);
			setCopied(true);
			window.setTimeout(() => setCopied(false), COPY_TOOLTIP_RESET_MS);
		} catch (error) {
			setCopied(false);
			logger.error('Failed to copy transaction hash', { error });
		}
	};

	return (
		<div className="relative flex items-center gap-1">
			<button
				type="button"
				onClick={() => {
					void handleCopy();
				}}
				aria-label={copied ? 'Transaction hash copied' : 'Copy transaction hash'}
				data-testid="trade-row-copy-hash"
				className="relative inline-flex size-7 items-center justify-center rounded-md bg-white/5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
			>
				{copied ? (
					<Check className="size-3.5 text-emerald-400" aria-hidden="true" />
				) : (
					<Copy className="size-3.5" aria-hidden="true" />
				)}
				{copied && (
					<span
						role="status"
						aria-live="polite"
						data-testid="trade-row-copy-tooltip"
						className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-emerald-300 shadow-lg"
					>
						Copied!
					</span>
				)}
			</button>
			<a
				href={explorerUrl}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="View transaction on Stellar Expert"
				data-testid="trade-row-explorer-link"
				className="inline-flex size-7 items-center justify-center rounded-md bg-white/5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
			>
				<ExternalLink className="size-3.5" aria-hidden="true" />
			</a>
		</div>
	);
}

// ─── skeleton loader ───────────────────────────────────────────────────────────

function SkeletonRow() {
	return (
		<div
			className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
			aria-hidden="true"
		>
			<div className="h-4 w-1/4 animate-pulse rounded bg-white/10" />
			<div className="h-4 w-12 animate-pulse rounded bg-white/10" />
			<div className="h-4 w-10 animate-pulse rounded bg-white/10" />
			<div className="h-4 w-16 animate-pulse rounded bg-white/10" />
			<div className="h-4 w-20 animate-pulse rounded bg-white/10" />
			<div className="ml-auto h-4 w-20 animate-pulse rounded bg-white/10" />
		</div>
	);
}

// ─── single row ───────────────────────────────────────────────────────────────

function TradeRow({ trade }: { trade: Trade }) {
	const isBuy = trade.tradeType === 'Buy';
	return (
		<div
			data-testid={`trade-row-${trade.tradeType.toLowerCase()}`}
			className={cn(
				'flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 pl-5 transition-colors hover:border-white/20 hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between',
				// Accent left border per acceptance criterion
				isBuy
					? 'border-l-4 border-l-emerald-500'
					: 'border-l-4 border-l-rose-500'
			)}
		>
			{/* Key name */}
			<span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
				{trade.keyName}
			</span>

			{/* Type pill */}
			<TradeTypePill type={trade.tradeType} />

			{/* Numeric columns */}
			<div className="flex items-center gap-4 text-xs text-white/60 sm:gap-6">
				<div className="flex flex-col items-end">
					<span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
						Qty
					</span>
					<span className="font-mono text-white/80">{trade.quantity}</span>
				</div>

				<div className="flex flex-col items-end">
					<span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
						Price / key
					</span>
					<span className="font-mono text-white/80">
						{trade.pricePerKey.toFixed(4)} XLM
					</span>
				</div>

				<div className="flex flex-col items-end">
					<span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
						Total
					</span>
					<span
						className={cn(
							'font-mono font-semibold',
							isBuy ? 'text-rose-400' : 'text-emerald-400'
						)}
					>
						{isBuy ? '−' : '+'}
						{totalCost(trade)} XLM
					</span>
				</div>

				<div className="flex flex-col items-end">
					<span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
						When
					</span>
					<span
						className="font-mono text-white/60"
						title={new Date(trade.timestamp).toLocaleString()}
					>
						{formatRelativeTime(trade.timestamp)}
					</span>
				</div>

				<div className="flex flex-col items-end">
					<span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
						Tx
					</span>
					<TradeHashActions transactionHash={trade.transactionHash} />
				</div>
			</div>
		</div>
	);
}

// ─── live activity feed ────────────────────────────────────────────────────────

function LiveActivityFeed({ wsUrl, keyId }: { wsUrl: string; keyId?: string }) {
	const [entries, setEntries] = useState<LiveTrade[]>([]);
	const [paused, setPaused] = useState(false);
	const pausedRef = useRef(false);
	const listRef = useRef<HTMLDivElement>(null);

	pausedRef.current = paused;

	useEffect(() => {
		const ws = new WebSocket(wsUrl);
		ws.onmessage = event => {
			let payload: unknown;
			try {
				payload = JSON.parse(String(event.data));
			} catch {
				return;
			}
			const trade = parseLiveSwap(payload);
			if (!trade) return;
			if (keyId && (payload as Record<string, unknown>).keyId !== keyId) return;
			// While paused, incoming events are buffered in the socket layer by
			// not updating state; we keep the socket open so no events are lost
			// from the stream itself. Resuming applies the latest state.
			if (pausedRef.current) {
				pendingRef.current.push(trade);
				return;
			}
			setEntries(prev => mergeLiveEntry(prev, trade));
		};
		return () => ws.close();
	}, [wsUrl, keyId]);

	// Events received while paused are queued and merged on resume.
	const pendingRef = useRef<LiveTrade[]>([]);
	const togglePaused = () => {
		if (paused) {
			const queued = pendingRef.current;
			pendingRef.current = [];
			if (queued.length > 0) {
				setEntries(prev =>
					queued.reduce((acc, t) => mergeLiveEntry(acc, t), prev)
				);
			}
		}
		setPaused(!paused);
	};

	// Auto-scroll to latest (top of list, newest first) when not paused.
	useEffect(() => {
		if (!paused && listRef.current) {
			listRef.current.scrollTop = 0;
		}
	}, [entries, paused]);

	return (
		<section aria-label="Live activity feed" data-testid="live-activity-feed" className="space-y-3">
			<div className="flex items-center justify-between">
				<h3 className="text-sm font-semibold text-white">Activity Feed</h3>
				<Button
					variant="outline"
					size="sm"
					onClick={togglePaused}
					aria-pressed={paused}
					data-testid="live-feed-toggle"
					className="rounded-xl border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
				>
					{paused ? <Play className="mr-1 size-3" aria-hidden="true" /> : <Pause className="mr-1 size-3" aria-hidden="true" />}
					{paused ? 'Resume' : 'Pause'}
				</Button>
			</div>

			{entries.length === 0 ? (
				<EmptyState
					title="Waiting for swaps"
					description="Live trading activity will appear here."
					data-testid="live-feed-empty"
				/>
			) : (
				<div
					ref={listRef}
					className="max-h-96 space-y-2 overflow-y-auto"
					data-testid="live-feed-list"
				>
					{entries.map(entry => {
						const isBuy = entry.tradeType === 'Buy';
						return (
							<div
								key={entry.id}
								data-testid="live-feed-entry"
								className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs"
							>
								<TradeTypePill type={entry.tradeType} />
								<span className="font-mono text-white/80">{entry.quantity}</span>
								<span className="font-mono text-white/80">{entry.pricePerKey.toFixed(4)} XLM</span>
								<span className="font-mono text-white/50" title={entry.wallet}>
									{truncateWallet(entry.wallet)}
								</span>
								<span className={cn('font-mono text-white/60', isBuy ? '' : '')}>
									{formatRelativeTime(entry.timestamp)}
								</span>
							</div>
						);
					})}
				</div>
			)}
		</section>
	);
}

// ─── main component ────────────────────────────────────────────────────────────

/**
 * Trade History Table — issue #784.
 *
 * Fetches from GET /users/:wallet/trades with cursor pagination and renders
 * a flat list of all settled trades. Buy rows carry a green left border;
 * sell rows carry a red left border. A "Load More" button is shown when
 * the server signals more pages exist. An empty-state panel is shown when
 * the user has no trade history.
 *
 * When `wsUrl` is provided, a live activity feed is rendered above the
 * history with real-time swap events (capped at 50, pause/resume supported).
 */
const TradeHistoryTable: React.FC<TradeHistoryTableProps> = ({
	walletAddress,
	infiniteScroll = false,
	wsUrl,
	keyId,
}) => {
	const {
		data,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
		isLoading,
		isError,
	} = useTradeHistory(walletAddress);

	const sentinelRef = useInfiniteScroll<HTMLDivElement>({
		enabled: infiniteScroll && !isFetchingNextPage && !isLoading,
		hasMore: Boolean(hasNextPage),
		onLoadMore: () => {
			void fetchNextPage();
		},
	});

	// Flatten pages and deduplicate by id (defensive against overlapping cursors)
	const trades = useMemo(() => {
		const seen = new Set<string>();
		const result: Trade[] = [];
		for (const page of data?.pages ?? []) {
			for (const trade of page.trades) {
				if (seen.has(trade.id)) continue;
				seen.add(trade.id);
				result.push(trade);
			}
		}
		return result;
	}, [data]);

	// ── Loading state ──────────────────────────────────────────────────────────
	if (isLoading) {
		return (
			<section
				className="space-y-2"
				aria-label="Loading trade history"
				aria-busy="true"
			>
				{Array.from({ length: 5 }).map((_, i) => (
					<SkeletonRow key={i} />
				))}
			</section>
		);
	}

	// ── Error state ────────────────────────────────────────────────────────────
	if (isError) {
		return (
			<EmptyState
				title="Couldn't load trade history"
				description="There was a problem fetching your trades. Please try again shortly."
				data-testid="trade-history-error"
			/>
		);
	}

	// ── Empty state ────────────────────────────────────────────────────────────
	if (trades.length === 0) {
		return (
			<EmptyState
				title="No trades yet"
				description="Your buy and sell history will appear here once you make your first trade."
				data-testid="trade-history-empty"
			/>
		);
	}

	// ── Populated table ────────────────────────────────────────────────────────
	return (
		<section aria-label="Trade history">
			{wsUrl && <LiveActivityFeed wsUrl={wsUrl} keyId={keyId} />}

			{/* Column header row — hidden on mobile, visible on sm+ */}
			<div className="mb-2 hidden items-center gap-4 px-5 text-[10px] font-bold uppercase tracking-widest text-white/30 sm:flex sm:justify-between">
				<span className="flex-1">Key</span>
				<div className="flex items-center gap-4 sm:gap-6">
					<span className="w-12 text-right">Type</span>
					<span className="w-10 text-right">Qty</span>
					<span className="w-20 text-right">Price / key</span>
					<span className="w-24 text-right">Total cost</span>
					<span className="flex items-center gap-1 w-24 text-right">
						<ClockIcon className="size-3" aria-hidden="true" />
						When
					</span>
					<span className="w-16 text-right">Tx</span>
				</div>
			</div>

			<VirtualList
				items={trades}
				estimateSize={() => 76}
				renderItem={trade => <TradeRow trade={trade} />}
				data-testid="trade-history-list"
				className="space-y-2 max-h-[600px]"
				aria-rowcount={trades.length}
				onNearEnd={infiniteScroll && hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
			/>

			{/* Infinite-scroll sentinel ───── auto-loads the next page (#921) */}
			{infiniteScroll && hasNextPage && (
				<div
					ref={sentinelRef}
					data-testid="trade-history-load-more-sentinel"
					aria-hidden="true"
					className="h-px"
				/>
			)}

			{/* Load More ─────────────────────────────────────────────────────── */}
			{hasNextPage && (
				<div className="mt-6 flex justify-center">
					<Button
						variant="outline"
						onClick={() => void fetchNextPage()}
						disabled={isFetchingNextPage}
						data-testid="trade-history-load-more"
						className="rounded-xl border-white/15 bg-white/5 px-8 text-white/80 hover:bg-white/10 hover:text-white"
					>
						{isFetchingNextPage ? 'Loading…' : 'Load More'}
					</Button>
				</div>
			)}
		</section>
	);
};

export default TradeHistoryTable;
