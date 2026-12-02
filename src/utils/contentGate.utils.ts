import type { ContentGateConfig, ContentGateType } from '@/types/contentGate';

/** Aliases the API has used for the gate types. */
const GATE_TYPE_ALIASES: Record<string, ContentGateType> = {
	none: 'none',
	no_gate: 'none',
	nogate: 'none',
	off: 'none',
	disabled: 'none',
	open: 'none',
	holder: 'holder',
	holder_required: 'holder',
	key_holder: 'holder',
	subscriber: 'subscriber',
	subscriber_required: 'subscriber',
	subscription: 'subscriber',
	threshold: 'threshold',
	token_threshold: 'threshold',
	amount: 'threshold',
};

/**
 * Narrows an unknown value to a gate type, accepting the aliases the API has
 * used. Returns null for anything else.
 */
export function isContentGateType(value: unknown): value is ContentGateType {
	if (typeof value !== 'string') return false;
	return GATE_TYPE_ALIASES[value.trim().toLowerCase()] !== undefined;
}

/** Resolves an unknown value to a gate type, or null when it is not one. */
export function resolveContentGateType(value: unknown): ContentGateType | null {
	if (!isContentGateType(value)) return null;
	return GATE_TYPE_ALIASES[value.trim().toLowerCase()];
}

/** Whether the key has a gate that must be enforced. */
export function isContentGateConfigured(config: ContentGateConfig): boolean {
	return config.gateType !== 'none';
}

/**
 * Requirement copy shown in the locked state for a gate (#1207):
 * "Holder Required", "Subscriber Required" or "Threshold (X tokens)".
 */
export function getContentGateRequirementLabel(
	config: ContentGateConfig
): string {
	switch (config.gateType) {
		case 'holder':
			return 'Holder Required';
		case 'subscriber':
			return 'Subscriber Required';
		case 'threshold': {
			const amount = config.thresholdAmount ?? 1;
			return `Threshold (${amount} token${amount === 1 ? '' : 's'})`;
		}
		default:
			return '';
	}
}

/** Call-to-action copy for the gate's unlock button. */
export function getContentGateCtaLabel(config: ContentGateConfig): string {
	return config.gateType === 'subscriber' ? 'Subscribe' : 'Buy Key';
}
