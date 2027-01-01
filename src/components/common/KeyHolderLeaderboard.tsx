import { useMemo, useState } from 'react';
import makeBlockie from 'ethereum-blockies-base64';
import {
	BarChart3,
	Coins,
	RefreshCw,
	Trophy,
	UserCheck,
	Wallet,
} from 'lucide-react';
import { useKeyHolderLeaderboard } from '@/hooks/useKeyHolderLeaderboard';
import CircularSpinner from '@/components/common/CircularSpinnerProps';
import Img from '@/components/common/Img';
import { Button } from '@/components/ui/button';
import type {
	KeyHolderLeaderboardEntry,
	KeyHolderLeaderboardTab,
} from '@/services/keyLeaderboard.service';
import { formatHolderCount, formatNumber } from '@/utils/numberFormat.utils';
import { truncateAddress } from '@/utils/whitelist.utils';
import { formatTimestampTooltip } from '@/utils/time.utils';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

const TABS: Array<{
	id: KeyHolderLeaderboardTab;
	label: string;
	icon: typeof BarChart3;
	metricLabel: string;
}> = [
	{ id: 'volume', label: 'Volume', icon: BarChart3, metricLabel: 'Trading volume' },
	{ id: 'earnings', label: 'Earnings', icon: Coins, metricLabel: 'Earnings received' },
	{ id: 'holdings', label: 'Holdings', icon: Wallet, metricLabel: 'Current holdings' },
];

function formatMetricValue(tab: KeyHolderLeaderboardTab, value: number): string {
	if (tab === 'holdings') {
		return formatHolderCount(value);
	}
	return `${formatNumber(value, { maximumFractionDigits: 2 })} XLM`;
}

function safeBlockie(address: string): string | null {
	try {
		return makeBlockie(address);
	} catch {
		return null;
	}
}

interface RowProps {
	entry: KeyHolderLeaderboardEntry;
	tab: KeyHolderLeaderboardTab;
	isCurrentUser: boolean;
	isPinned?: boolean;
}

function LeaderboardRow({ entry, tab, isCurrentUser, isPinned = false }: RowProps) {
	const avatar = safeBlockie(entry.wallet);
	const walletLabel = truncateAddress(entry.wallet, 6, 4) || entry.wallet || 'Unknown wallet';

	return (
		<li
			className={cn(
				'grid grid-cols-[56px_minmax(0,1fr)_minmax(96px,auto)] items-center gap-3 border-b border-white/5 px-3 py-3 transition-colors',
				isCurrentUser && 'bg-amber-400/10',
				isPinned && 'border-t border-amber-400/30 border-b-0'
			)}
			data-testid={isPinned ? 'leaderboard-pinned-row' : `leaderboard-row-${entry.rank}`}
			data-current-user={isCurrentUser ? 'true' : undefined}
		>
			<div className="flex items-center gap-2">
				<span
					className={cn(
						'inline-flex min-w-7 items-center justify-center font-mono text-sm font-bold tabular-nums',
						entry.rank <= 3 ? 'text-amber-300' : 'text-white/60'
					)}
					data-testid={`leaderboard-rank-${entry.rank}`}
					aria-label={`Rank ${entry.rank}`}
				>
					{entry.rank <= 3 ? <Trophy className="mr-1 size-3.5" aria-hidden="true" /> : null}
					{entry.rank}
				</span>
			</div>
			<div className="flex min-w-0 items-center gap-3">
				{avatar ? (
					<Img
						src={avatar}
						width={32}
						height={32}
						alt=""
						aria-hidden="true"
						className="size-8 shrink-0 rounded-full border border-white/15 object-cover"
						style={{ imageRendering: 'pixelated' }}
					/>
				) : (
					<div
						aria-hidden="true"
						className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[10px] font-bold text-white/70"
					>
						{entry.wallet.slice(0, 2).toUpperCase() || '??'}
					</div>
				)}
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<span
							className={cn(
								'truncate font-mono text-sm font-medium',
								isCurrentUser ? 'text-amber-300' : 'text-white'
							)}
							title={entry.wallet}
							data-testid="leaderboard-wallet"
						>
							{walletLabel}
						</span>
						{isCurrentUser && (
							<span
								className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-amber-300"
								data-testid="leaderboard-current-user-badge"
							>
								<UserCheck className="size-2.5" aria-hidden="true" />
								You
							</span>
						)}
					</div>
				</div>
			</div>
			<div className="text-right">
				<span
					className={cn(
						'font-mono text-sm font-semibold tabular-nums',
						isCurrentUser ? 'text-amber-300' : 'text-white/80'
					)}
					data-testid={`leaderboard-value-${entry.rank}`}
				>
					{formatMetricValue(tab, entry.value)}
				</span>
			</div>
		</li>
	);
}

interface KeyHolderLeaderboardProps {
	keyId: string;
	connectedWalletAddress?: string | null;
}

export default function KeyHolderLeaderboard({
	keyId,
	connectedWalletAddress,
}: KeyHolderLeaderboardProps) {
	const [tab, setTab] = useState<KeyHolderLeaderboardTab>('volume');
	const [page, setPage] = useState(0);

	const { data, isLoading, isError, isFetching, refetch, dataUpdatedAt } =
		useKeyHolderLeaderboard(keyId, tab);

	const entries = useMemo(() => data ?? [], [data]);
	const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
	const safePage = Math.min(page, totalPages - 1);
	const pageEntries = useMemo(() => {
		const start = safePage * PAGE_SIZE;
		return entries.slice(start, start + PAGE_SIZE);
	}, [entries, safePage]);

	const connectedWallet = connectedWalletAddress?.toLowerCase() ?? '';
	const connectedIndex = connectedWallet
		? entries.findIndex(entry => entry.wallet.toLowerCase() === connectedWallet)
		: -1;
	const currentUserEntry = connectedIndex >= 0 ? entries[connectedIndex] : undefined;
	const isCurrentUserOnPage = pageEntries.some(
		entry => connectedWallet && entry.wallet.toLowerCase() === connectedWallet
	);
	const pinnedEntry = currentUserEntry && !isCurrentUserOnPage ? currentUserEntry : undefined;

	const activeTab = TABS.find(item => item.id === tab) ?? TABS[0];
	const lastUpdated = dataUpdatedAt
		? formatTimestampTooltip(dataUpdatedAt, { showAbsolute: false })
		: null;

	const handleTabChange = (nextTab: KeyHolderLeaderboardTab) => {
		setTab(nextTab);
		setPage(0);
	};

	return (
		<div
			className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
			data-testid="key-holder-leaderboard"
		>
			<div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
				<div>
					<h2 className="font-grotesque text-xl font-black tracking-tight text-white">
						Leaderboard
					</h2>
					<p className="mt-1 text-xs text-white/50">
						Top holders ranked by {activeTab.label.toLowerCase()}.
					</p>
					<p
						className="mt-2 text-[11px] text-white/40"
						data-testid="leaderboard-last-updated"
					>
						Last updated: {lastUpdated?.display ?? '—'}
					</p>
				</div>
				<div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
					<div
						role="tablist"
						aria-label="Leaderboard ranking tabs"
						className="inline-flex rounded-xl border border-white/10 bg-slate-900/60 p-1"
					>
						{TABS.map(item => {
							const Icon = item.icon;
							const selected = item.id === tab;
							return (
								<button
									key={item.id}
									type="button"
									role="tab"
									aria-selected={selected}
									data-testid={`leaderboard-tab-${item.id}`}
									onClick={() => handleTabChange(item.id)}
									className={cn(
										'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:px-4',
										selected
											? 'bg-amber-400 text-slate-950'
											: 'text-white/60 hover:bg-white/5 hover:text-white'
									)}
								>
									<Icon className="size-3.5" aria-hidden="true" />
									{item.label}
								</button>
							);
						})}
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="border-white/15 bg-white/5 text-white hover:bg-white/10"
						onClick={() => void refetch()}
						disabled={isFetching}
						data-testid="leaderboard-refresh"
						aria-label="Refresh leaderboard"
					>
						<RefreshCw
							className={cn('mr-2 size-3.5', isFetching && 'animate-spin motion-reduce:animate-none')}
							aria-hidden="true"
						/>
						Refresh
					</Button>
				</div>
			</div>

			<div
				className="grid grid-cols-[56px_minmax(0,1fr)_minmax(96px,auto)] gap-3 border-b border-white/10 px-3 pb-2 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/40"
				aria-hidden="true"
			>
				<span>Rank</span>
				<span>Holder</span>
				<span className="text-right">{activeTab.metricLabel}</span>
			</div>

			{isError ? (
				<div className="py-12 text-center" data-testid="leaderboard-error">
					<p className="text-sm text-white/60">Unable to load the leaderboard.</p>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="mt-4 border-white/15 bg-white/5 text-white"
						onClick={() => void refetch()}
					>
						Try again
					</Button>
				</div>
			) : isLoading ? (
				<div className="flex justify-center py-12" data-testid="leaderboard-loading">
					<CircularSpinner size={28} color="white" />
				</div>
			) : entries.length < 2 ? (
				<div className="py-12 text-center" data-testid="leaderboard-empty">
					<p className="text-sm font-medium text-white/70">Not enough holders yet</p>
					<p className="mt-1 text-xs text-white/45">
						Leaderboard rankings appear when a key has at least two holders.
					</p>
				</div>
			) : (
				<>
					<ol data-testid="leaderboard-list">
						{pageEntries.map(entry => {
							const isCurrentUser =
								Boolean(connectedWallet) &&
								entry.wallet.toLowerCase() === connectedWallet;
							return (
								<LeaderboardRow
									key={`${tab}-${entry.rank}-${entry.id}`}
									entry={entry}
									tab={tab}
									isCurrentUser={isCurrentUser}
								/>
							);
						})}
					</ol>

					{pinnedEntry && (
						<div className="mt-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.04]">
							<p className="px-3 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300/70">
								Your rank
							</p>
							<ol data-testid="leaderboard-pinned-list">
								<LeaderboardRow
									key={`pinned-${tab}-${pinnedEntry.rank}-${pinnedEntry.id}`}
									entry={pinnedEntry}
									tab={tab}
									isCurrentUser
									isPinned
								/>
							</ol>
						</div>
					)}

					<div className="mt-4 flex items-center justify-between gap-3">
						<p className="text-xs text-white/45" data-testid="leaderboard-page-label">
							Page {safePage + 1} of {totalPages}
						</p>
						<div className="flex items-center gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="border-white/15 bg-white/5 text-white hover:bg-white/10"
								onClick={() => setPage(p => Math.max(0, p - 1))}
								disabled={safePage === 0 || isFetching}
								data-testid="leaderboard-prev-page"
							>
								Previous
							</Button>
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="border-white/15 bg-white/5 text-white hover:bg-white/10"
								onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
								disabled={safePage >= totalPages - 1 || isFetching}
								data-testid="leaderboard-next-page"
							>
								Next
							</Button>
						</div>
					</div>
				</>
			)}
		</div>
	);
}
