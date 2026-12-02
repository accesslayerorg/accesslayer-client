/**
 * Gate types a creator can configure for a key's gated content (#1207).
 *
 * `none` disables the gate entirely; the other three are the access rules the
 * key detail page renders for holders.
 */
export type ContentGateType = 'none' | 'holder' | 'subscriber' | 'threshold';

/** A key's content gate configuration. */
export interface ContentGateConfig {
	/** Configured gate type. */
	gateType: ContentGateType;
	/**
	 * Minimum token amount required by the threshold gate.
	 * Null for every other gate type.
	 */
	thresholdAmount: number | null;
}

/** A key without a configured gate: all content is open. */
export const NO_CONTENT_GATE: ContentGateConfig = {
	gateType: 'none',
	thresholdAmount: null,
};
