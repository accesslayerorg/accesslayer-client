import type { KeyHolderEntry } from '@/services/course.service';
import type {
	DividendHolderPreviewEntry,
	DividendHolderSummary,
	DividendTokenCode,
} from '@/types/keyDividend';
import { parseTokenAmount, STROOPS_PER_TOKEN } from '@/utils/tokenAmount.utils';

/** How many top holders are shown in the dividend declaration preview. */
export const DIVIDEND_PREVIEW_TOP_HOLDERS = 10;

/** Minimum dividend pool amount (in token units). */
export const MIN_DIVIDEND_AMOUNT = 1;

/** Tokens a creator can declare a dividend pool in. */
export const DIVIDEND_TOKENS: readonly DividendTokenCode[] = [
	'XLM',
	'USDC',
	'EURC',
	'WETH',
] as const;

export const DEFAULT_DIVIDEND_TOKEN: DividendTokenCode = 'XLM';

function toNonNegative(value: unknown): number {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
		return 0;
	}
	return value;
}

function roundToTwoDecimals(value: number): number {
	return Math.round(value * 100) / 100;
}

/**
 * Filters out holders with no keys and returns the rest sorted by key count
 * (descending), breaking ties by wallet address so the preview order is
 * stable across refetches.
 */
export function getEligibleDividendHolders(
	holders: KeyHolderEntry[] | null | undefined
): KeyHolderEntry[] {
	if (!Array.isArray(holders)) return [];
	return holders
		.filter(holder => toNonNegative(holder.keyCount) > 0)
		.sort((a, b) => {
			const delta = b.keyCount - a.keyCount;
			if (delta !== 0) return delta;
			return a.walletAddress.localeCompare(b.walletAddress);
		});
}

/**
 * Computes the pro-rata allocation for the top holders of a dividend pool.
 * A holder's share is their key count over the total keys held by every
 * eligible holder.
 */
export function computeDividendPreview(
	holders: KeyHolderEntry[] | null | undefined,
	amount: number,
	limit: number = DIVIDEND_PREVIEW_TOP_HOLDERS
): DividendHolderPreviewEntry[] {
	const eligible = getEligibleDividendHolders(holders);
	if (eligible.length === 0 || !Number.isFinite(amount) || amount <= 0) {
		return [];
	}

	const totalKeys = eligible.reduce((sum, holder) => sum + holder.keyCount, 0);
	if (totalKeys <= 0) return [];

	return eligible.slice(0, Math.max(0, limit)).map(holder => {
		const share = holder.keyCount / totalKeys;
		return {
			walletAddress: holder.walletAddress,
			displayName: holder.displayName,
			keyCount: holder.keyCount,
			share,
			estimatedAmount: roundToTwoDecimals(amount * share),
		};
	});
}

/**
 * Computes the holder count and average per-holder share for a dividend
 * pool. `averageShare` is the pool divided evenly across all eligible
 * holders (not weighted by key count).
 */
export function computeDividendHolderSummary(
	holders: KeyHolderEntry[] | null | undefined,
	amount: number
): DividendHolderSummary {
	const eligible = getEligibleDividendHolders(holders);
	const totalHolders = eligible.length;
	const totalKeys = eligible.reduce((sum, holder) => sum + holder.keyCount, 0);
	const usableAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;

	return {
		totalHolders,
		totalKeys,
		averageShare:
			totalHolders > 0 ? roundToTwoDecimals(usableAmount / totalHolders) : 0,
	};
}

/**
 * Parses a raw dividend amount input using the same seven-decimal token
 * parser as the distribution flow. Returns null when empty or invalid.
 */
export function parseDividendAmount(input: string): number | null {
	const stroops = parseTokenAmount(input);
	if (stroops === null) return null;
	const parsed = Number(stroops) / Number(STROOPS_PER_TOKEN);
	return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Validates a raw dividend amount input. Returns an inline error message, or
 * null when the input is valid.
 */
export function getDividendAmountError(
	input: string,
	token: DividendTokenCode = DEFAULT_DIVIDEND_TOKEN
): string | null {
	const trimmed = input.trim();
	if (trimmed === '') return 'Dividend amount is required';
	const parsed = parseDividendAmount(trimmed);
	if (parsed === null) return 'Enter a valid number with up to 7 decimals';
	if (parsed < MIN_DIVIDEND_AMOUNT) {
		return `Minimum dividend is ${MIN_DIVIDEND_AMOUNT} ${token}`;
	}
	return null;
}

/** Formats an amount in the given token for display in the preview. */
export function formatDividendAmount(
	amount: number | null | undefined,
	token: DividendTokenCode = DEFAULT_DIVIDEND_TOKEN
): string {
	if (amount == null || !Number.isFinite(amount)) return `0.00 ${token}`;
	const formatted = new Intl.NumberFormat('en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
		useGrouping: false,
	}).format(amount);
	return `${formatted} ${token}`;
}
