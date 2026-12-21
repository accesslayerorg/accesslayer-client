/**
 * Pure helpers for the live price ticker (#1483).
 */

export type TickerSource = 'watchlist' | 'trending' | 'both';

/** Minimal shape of a key the ticker can show. */
export interface TickerKeyInput {
	id: string;
	title?: string;
	symbol?: string | null;
	instructorId?: string;
	price?: number | null;
	priceStroops?: number | null;
	change24h?: number | null;
	priceChange24h?: number | null;
}

export interface TickerItem {
	id: string;
	symbol: string;
	name: string;
	/** Price in XLM. */
	price: number;
	/** 24h change as a percentage, or null when unknown. */
	change24h: number | null;
	/** Where the key came from. A watched key that is also trending is `both`. */
	origin: 'watchlist' | 'trending' | 'both';
}

const STROOPS_PER_XLM = 10_000_000;

/** Derives a short, upper-case ticker symbol for a key. */
export function deriveTickerSymbol(key: TickerKeyInput): string {
	const explicit = key.symbol?.trim();
	if (explicit) return explicit.toUpperCase().slice(0, 8);
	const handle = key.instructorId?.replace(/^@/, '').trim();
	if (handle) return handle.toUpperCase().slice(0, 8);
	const title = key.title?.trim();
	if (title) {
		const initials = title
			.split(/\s+/)
			.map(word => word[0])
			.join('');
		return (initials.length >= 2 ? initials : title)
			.toUpperCase()
			.slice(0, 8);
	}
	return key.id.toUpperCase().slice(0, 8);
}

function resolvePrice(key: TickerKeyInput): number | null {
	if (
		typeof key.priceStroops === 'number' &&
		Number.isFinite(key.priceStroops)
	) {
		return key.priceStroops / STROOPS_PER_XLM;
	}
	if (typeof key.price === 'number' && Number.isFinite(key.price)) {
		return key.price;
	}
	return null;
}

function resolveChange(key: TickerKeyInput): number | null {
	const change = key.priceChange24h ?? key.change24h;
	return typeof change === 'number' && Number.isFinite(change) ? change : null;
}

export interface MergeTickerInput {
	/** Keys on the user's watchlist (snapshots saved when bookmarked). */
	watchlist: readonly TickerKeyInput[];
	/** Top trending keys, already ranked. */
	trending: readonly TickerKeyInput[];
	/** Latest prices for any key, keyed by id; wins over snapshot prices. */
	latestPrices?: ReadonlyMap<string, TickerKeyInput>;
	/** Which lists to include. */
	source: TickerSource;
	/** Maximum number of trending keys to include. */
	trendingLimit?: number;
}

/**
 * Merges watchlist and trending keys into one de-duplicated list. Watched keys
 * come first (in watchlist order), then trending keys in rank order. Prices
 * and changes come from `latestPrices` when available so watchlist snapshots
 * never show an outdated price. Keys without any known price are dropped.
 */
export function mergeTickerItems({
	watchlist,
	trending,
	latestPrices,
	source,
	trendingLimit = 10,
}: MergeTickerInput): TickerItem[] {
	const includeWatchlist = source === 'watchlist' || source === 'both';
	const includeTrending = source === 'trending' || source === 'both';

	const trendingIds = new Set(
		trending.slice(0, trendingLimit).map(key => key.id)
	);
	const byId = new Map<string, TickerItem>();

	const add = (key: TickerKeyInput, origin: TickerItem['origin']) => {
		const latest = latestPrices?.get(key.id);
		const merged: TickerKeyInput = latest ? { ...key, ...latest } : key;
		const price = resolvePrice(merged);
		if (price === null) return;

		const existing = byId.get(key.id);
		if (existing) {
			if (existing.origin !== origin) existing.origin = 'both';
			return;
		}
		byId.set(key.id, {
			id: key.id,
			symbol: deriveTickerSymbol(merged),
			name: merged.title?.trim() || deriveTickerSymbol(merged),
			price,
			change24h: resolveChange(merged),
			origin:
				origin === 'watchlist' && includeTrending && trendingIds.has(key.id)
					? 'both'
					: origin,
		});
	};

	if (includeWatchlist) watchlist.forEach(key => add(key, 'watchlist'));
	if (includeTrending) {
		trending.slice(0, trendingLimit).forEach(key => add(key, 'trending'));
	}

	return [...byId.values()];
}

export type ChangeDirection = 'up' | 'down' | 'flat' | 'unknown';

export function getChangeDirection(change: number | null): ChangeDirection {
	if (change === null) return 'unknown';
	if (change > 0) return 'up';
	if (change < 0) return 'down';
	return 'flat';
}

/** Formats a change with an explicit sign, e.g. "+4.20%", "−1.05%", "0.00%". */
export function formatTickerChange(change: number | null): string {
	if (change === null) return '—';
	const abs = Math.abs(change).toFixed(2);
	if (change > 0) return `+${abs}%`;
	if (change < 0) return `\u2212${abs}%`;
	return `${abs}%`;
}

/** Formats an XLM price for the ticker. */
export function formatTickerPrice(price: number): string {
	const digits = price >= 100 ? 0 : price >= 1 ? 2 : 4;
	return `${price.toLocaleString(undefined, {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})} XLM`;
}
