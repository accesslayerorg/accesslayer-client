import { env } from '@/utils/env.utils';
import { formatNumber } from '@/utils/numberFormat.utils';
import {
	resolveCreatorKeyPriceStroops,
	type CreatorKeyPriceFields,
} from '@/utils/keyPriceDisplay.utils';

/**
 * Value-parity guard for atomic swap proposals (#1650).
 *
 * A swap is priced from the two keys' current bonding-curve prices at the
 * moment the proposal is drafted. `parity deviation` is how far the two legs
 * sit from equal value, expressed in basis points (1 bps = 0.01%) against the
 * lower-valued leg, so the number reads as the relative shortfall on whichever
 * side is giving up more value. Proposals above the configured tolerance are
 * refused client-side instead of being submitted and burned into a signature.
 */

/** Default tolerance: 500 bps (5%). */
export const DEFAULT_MAX_PARITY_DEVIATION_BPS = 500;

/** Basis points in 100%, the hard ceiling for a tolerance value. */
export const MAX_BPS = 10_000;

export type SwapParityFavoredSide = 'offered' | 'wanted' | 'even';

export interface SwapParityInput {
	/** Units of the offered key. */
	offeredAmount: number;
	/** Units of the desired key. */
	desiredAmount: number;
	/** Key being offered; its `priceStroops` (or legacy `price`) is the live price. */
	offeredKey?: CreatorKeyPriceFields | null;
	/** Key being requested. */
	desiredKey?: CreatorKeyPriceFields | null;
	/**
	 * Tolerance override in basis points. When omitted the value configured
	 * through `VITE_MAX_PARITY_DEVIATION_BPS` is used.
	 */
	maxDeviationBps?: number | null;
}

export interface SwapParityResult {
	/** False when either leg cannot be priced, so nothing is enforced. */
	isComputable: boolean;
	/** Offered leg value in stroops (price x amount). */
	offeredValueStroops: number;
	/** Desired leg value in stroops (price x amount). */
	desiredValueStroops: number;
	/** Deviation from equal value in basis points, or null when uncomputable. */
	deviationBps: number | null;
	/** Tolerance applied to this comparison, in basis points. */
	maxDeviationBps: number;
	/** True when the proposal must be blocked. */
	exceedsTolerance: boolean;
	/** Side the swap currently favours, or null when uncomputable. */
	favoredSide: SwapParityFavoredSide | null;
}

/**
 * Normalizes a tolerance value to a finite basis-point count clamped to
 * [0, 10000], falling back to the default for missing or invalid input.
 */
export function resolveMaxParityDeviationBps(value?: number | null): number {
	if (value == null || !Number.isFinite(value) || value < 0) {
		return DEFAULT_MAX_PARITY_DEVIATION_BPS;
	}
	return Math.min(Math.round(value), MAX_BPS);
}

/** Tolerance configured for this build. */
export function getConfiguredMaxParityDeviationBps(): number {
	return resolveMaxParityDeviationBps(env.VITE_MAX_PARITY_DEVIATION_BPS);
}

/**
 * Computes the value parity of a proposed swap from live key prices.
 * Never throws: unpriceable legs return `isComputable: false` so the caller
 * keeps its previous behaviour instead of blocking a valid proposal.
 */
export function computeSwapParity(input: SwapParityInput): SwapParityResult {
	const maxDeviationBps =
		input.maxDeviationBps == null
			? getConfiguredMaxParityDeviationBps()
			: resolveMaxParityDeviationBps(input.maxDeviationBps);
	const offeredAmount = input.offeredAmount;
	const desiredAmount = input.desiredAmount;

	const uncomputable: SwapParityResult = {
		isComputable: false,
		offeredValueStroops: 0,
		desiredValueStroops: 0,
		deviationBps: null,
		maxDeviationBps,
		exceedsTolerance: false,
		favoredSide: null,
	};

	if (
		!Number.isFinite(offeredAmount) ||
		!Number.isFinite(desiredAmount) ||
		offeredAmount <= 0 ||
		desiredAmount <= 0
	) {
		return uncomputable;
	}

	const offeredPriceStroops = resolveCreatorKeyPriceStroops(
		input.offeredKey ?? {}
	);
	const desiredPriceStroops = resolveCreatorKeyPriceStroops(
		input.desiredKey ?? {}
	);
	if (
		offeredPriceStroops == null ||
		desiredPriceStroops == null ||
		!Number.isFinite(offeredPriceStroops) ||
		!Number.isFinite(desiredPriceStroops) ||
		offeredPriceStroops <= 0 ||
		desiredPriceStroops <= 0
	) {
		return uncomputable;
	}

	const offeredValueStroops = Math.round(offeredPriceStroops * offeredAmount);
	const desiredValueStroops = Math.round(desiredPriceStroops * desiredAmount);
	const lowerValue = Math.min(offeredValueStroops, desiredValueStroops);
	const higherValue = Math.max(offeredValueStroops, desiredValueStroops);

	if (lowerValue <= 0) return uncomputable;

	const deviationBps = Math.round(((higherValue - lowerValue) / lowerValue) * MAX_BPS);
	const favoredSide: SwapParityFavoredSide =
		offeredValueStroops === desiredValueStroops
			? 'even'
			: offeredValueStroops > desiredValueStroops
				? 'offered'
				: 'wanted';

	return {
		isComputable: true,
		offeredValueStroops,
		desiredValueStroops,
		deviationBps,
		maxDeviationBps,
		exceedsTolerance: deviationBps > maxDeviationBps,
		favoredSide,
	};
}

/**
 * Formats a basis-point deviation as a percentage string with two decimals
 * ("5.00%", "100.00%"), so a tolerance reads the same everywhere it is shown.
 */
export function formatParityDeviationPercent(bps: number | null): string {
	if (bps == null || !Number.isFinite(bps)) return 'n/a';
	return `${formatNumber(bps / 100, {
		maximumFractionDigits: 2,
		minimumFractionDigits: 2,
	})}%`;
}
