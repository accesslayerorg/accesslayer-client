import { describe, it, expect } from 'vitest';
import {
	getContentGateCtaLabel,
	getContentGateRequirementLabel,
	isContentGateConfigured,
	resolveContentGateType,
} from '@/utils/contentGate.utils';
import type { ContentGateConfig } from '@/types/contentGate';

describe('content gate utils (#1207)', () => {
	it.each([
		['holder', 'holder'],
		['holder_required', 'holder'],
		['subscriber', 'subscriber'],
		['subscriber_required', 'subscriber'],
		['threshold', 'threshold'],
		['token_threshold', 'threshold'],
		['none', 'none'],
		['no_gate', 'none'],
		['disabled', 'none'],
		[' HOLDER ', 'holder'],
	])('resolves the %s alias to %s', (input, expected) => {
		expect(resolveContentGateType(input)).toBe(expected);
	});

	it('rejects unknown gate types', () => {
		expect(resolveContentGateType('mystery')).toBeNull();
		expect(resolveContentGateType(undefined)).toBeNull();
		expect(resolveContentGateType(42)).toBeNull();
	});

	it('labels each gate type requirement', () => {
		const cases: Array<[ContentGateConfig, string]> = [
			[{ gateType: 'holder', thresholdAmount: null }, 'Holder Required'],
			[
				{ gateType: 'subscriber', thresholdAmount: null },
				'Subscriber Required',
			],
			[
				{ gateType: 'threshold', thresholdAmount: 5 },
				'Threshold (5 tokens)',
			],
			[{ gateType: 'threshold', thresholdAmount: 1 }, 'Threshold (1 token)'],
			[{ gateType: 'none', thresholdAmount: null }, ''],
		];

		for (const [config, label] of cases) {
			expect(getContentGateRequirementLabel(config)).toBe(label);
		}
	});

	it('picks the CTA per gate type', () => {
		expect(
			getContentGateCtaLabel({ gateType: 'holder', thresholdAmount: null })
		).toBe('Buy Key');
		expect(
			getContentGateCtaLabel({ gateType: 'threshold', thresholdAmount: 3 })
		).toBe('Buy Key');
		expect(
			getContentGateCtaLabel({
				gateType: 'subscriber',
				thresholdAmount: null,
			})
		).toBe('Subscribe');
	});

	it('treats only configured gates as enforced', () => {
		expect(
			isContentGateConfigured({ gateType: 'none', thresholdAmount: null })
		).toBe(false);
		expect(
			isContentGateConfigured({ gateType: 'holder', thresholdAmount: null })
		).toBe(true);
	});
});
