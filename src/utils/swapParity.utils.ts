/**
 * Parity deviation maths for atomic key swaps (#1650).
 *
 * A swap is "at parity" when the market value of the leg you offer equals the
 * market value of the leg you ask for. Deviation is expressed in basis points
 * relative to the offered leg, which is the leg the proposer is giving up, so a
 * positive deviation always means "I am asking for more value than I give".
 *
 * All arithmetic is done in stroops (1 XLM = 10_000_000 stroops) using integers
 * so the tolerance boundary is not moved by floating point error.
 */

/** 100% expressed in basis points. */
export const BPS_DENOMINATOR = 10_000;

/**
 * Fallback tolerance used when the backend does not (yet) expose
 * `max_parity_deviation_bps` for the deployment. 500 bps = 5%.
 */
export const DEFAULT_MAX_PARITY_DEVIATION_BPS = 500;

export interface SwapParityInput {
	/** Current bonding-curve price of one unit of the offered key, in stroops. */
	offeredPriceStroops: number;
	/** How many units of the offered key the proposer gives up. */
	offeredAmount: number;
	/** Current bonding-curve price of one unit of the desired key, in stroops. */
	desiredPriceStroops: number;
	/** How many units of the desired key the proposer asks for. */
	desiredAmount: number;
	/** Configured tolerance; defaults to {@link DEFAULT_MAX_PARITY_DEVIATION_BPS}. */
	maxDeviationBps?: number;
}

export interface SwapParityResult {
	/** Total value of the offered leg, in stroops. */
	offeredValueStroops: number;
	/** Total value of the desired leg, in stroops. */
	desiredValueStroops: number;
	/** Signed deviation in bps: positive when asking for more than is offered. */
	deviationBps: number;
	/** Absolute deviation in bps. */
	absoluteDeviationBps: number;
	/** Absolute deviation as a percentage, e.g. 3.25 for 3.25%. */
	deviationPercent: number;
	/** The tolerance the comparison was made against. */
	toleranceBps: number;
	/** Tolerance expressed as a percentage, for display. */
	tolerancePercent: number;
	/** True when |deviation| exceeds the configured tolerance. */
	exceedsTolerance: boolean;
	/** False until both legs have usable prices and positive amounts. */
	isComputable: boolean;
}

const EMPTY_RESULT_BASE = {
	offeredValueStroops: 0,
	desiredValueStroops: 0,
	deviationBps: 0,
	absoluteDeviationBps: 0,
	deviationPercent: 0,
	exceedsTolerance: false,
	isComputable: false,
};

function toSafeInteger(value: number): number {
	if (!Number.isFinite(value) || value < 0) return 0;
	return Math.round(value);
}

export function normalizeToleranceBps(value?: number | null): number {
	if (value == null || !Number.isFinite(value) || value < 0) {
		return DEFAULT_MAX_PARITY_DEVIATION_BPS;
	}
	return Math.min(Math.round(value), BPS_DENOMINATOR);
}

/**
 * Computes the parity deviation between the two legs of a proposed swap.
 *
 * `deviationBps = (desiredValue - offeredValue) / offeredValue * BPS_DENOMINATOR`
 *
 * The division is done with integer arithmetic and half-up rounding so that a
 * leg pair sitting exactly on the tolerance boundary stays inside it (the
 * boundary is inclusive: deviation equal to the tolerance is allowed).
 */
export function computeSwapParity(input: SwapParityInput): SwapParityResult {
	const toleranceBps = normalizeToleranceBps(input.maxDeviationBps);
	const tolerancePercent = toleranceBps / (BPS_DENOMINATOR / 100);

	const offeredPrice = toSafeInteger(input.offeredPriceStroops);
	const desiredPrice = toSafeInteger(input.desiredPriceStroops);
	const offeredAmount = toSafeInteger(input.offeredAmount);
	const desiredAmount = toSafeInteger(input.desiredAmount);

	const computable =
		offeredPrice > 0 &&
		desiredPrice > 0 &&
		offeredAmount > 0 &&
		desiredAmount > 0;

	if (!computable) {
		return {
			...EMPTY_RESULT_BASE,
			toleranceBps,
			tolerancePercent,
		};
	}

	const offeredValueStroops = offeredPrice * offeredAmount;
	const desiredValueStroops = desiredPrice * desiredAmount;

	const signedDelta = desiredValueStroops - offeredValueStroops;
	const absoluteDelta = Math.abs(signedDelta);

	// Half-up integer rounding of absoluteDelta / offeredValue * BPS_DENOMINATOR.
	const scaled = absoluteDelta * BPS_DENOMINATOR;
	const absoluteDeviationBps = Math.floor(
		(scaled * 2 + offeredValueStroops) / (2 * offeredValueStroops)
	);
	const deviationBps =
		signedDelta < 0 ? -absoluteDeviationBps : absoluteDeviationBps;

	return {
		offeredValueStroops,
		desiredValueStroops,
		deviationBps,
		absoluteDeviationBps,
		deviationPercent: absoluteDeviationBps / (BPS_DENOMINATOR / 100),
		toleranceBps,
		tolerancePercent,
		// The boundary itself is inside tolerance; only an overrun blocks submission.
		exceedsTolerance: absoluteDeviationBps > toleranceBps,
		isComputable: true,
	};
}

/** Formats a percentage for display, always with two decimals. */
export function formatDeviationPercent(percent: number): string {
	return `${(Number.isFinite(percent) ? Math.abs(percent) : 0).toFixed(2)}%`;
}
