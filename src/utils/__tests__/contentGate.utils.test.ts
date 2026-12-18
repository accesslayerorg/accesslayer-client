import { describe, expect, it } from 'vitest';
import {
	CONTENT_GATE_OPTIONS,
	getContentGateCtaLabel,
	getContentGateRequirementLabel,
	getGateThresholdError,
	isContentGateConfigured,
	isContentGateType,
	parseGateThreshold,
	resolveContentGateType,
} from '../contentGate.utils';
import type { ContentGateConfig } from '@/types/contentGate';

describe('CONTENT_GATE_OPTIONS (#1221)', () => {
	it('offers the four gate types', () => {
		expect(CONTENT_GATE_OPTIONS.map(option => option.id)).toEqual([
			'none',
			'holder',
			'subscriber',
			'threshold',
		]);
	});

	it('labels every option', () => {
		expect(CONTENT_GATE_OPTIONS.map(option => option.label)).toEqual([
			'No Gate',
			'Holder Required',
			'Subscriber Required',
			'Threshold (token amount)',
		]);
	});
});

describe('isContentGateType (#1221)', () => {
	it('accepts the known gate types and their aliases', () => {
		expect(isContentGateType('none')).toBe(true);
		expect(isContentGateType('holder')).toBe(true);
		expect(isContentGateType('subscriber')).toBe(true);
		expect(isContentGateType('threshold')).toBe(true);
		expect(isContentGateType('holder_required')).toBe(true);
	});

	it('rejects anything else', () => {
		expect(isContentGateType('mystery')).toBe(false);
		expect(isContentGateType(3)).toBe(false);
		expect(isContentGateType(null)).toBe(false);
	});
});

describe('resolveContentGateType (#1207, #1221)', () => {
	it('maps an alias to its gate type', () => {
		expect(resolveContentGateType('SUBSCRIBER_REQUIRED')).toBe('subscriber');
		expect(resolveContentGateType('no_gate')).toBe('none');
	});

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

	it('returns null for an unknown type', () => {
		expect(resolveContentGateType('mystery')).toBeNull();
		expect(resolveContentGateType(undefined)).toBeNull();
		expect(resolveContentGateType(42)).toBeNull();
	});
});

describe('parseGateThreshold (#1221)', () => {
	it('parses a whole number of tokens', () => {
		expect(parseGateThreshold('250')).toBe(250);
		expect(parseGateThreshold(' 12 ')).toBe(12);
	});

	it('rejects blank, fractional and out-of-range input', () => {
		expect(parseGateThreshold('')).toBeNull();
		expect(parseGateThreshold('   ')).toBeNull();
		expect(parseGateThreshold('1.5')).toBeNull();
		expect(parseGateThreshold('0')).toBeNull();
		expect(parseGateThreshold('-5')).toBeNull();
		expect(parseGateThreshold('abc')).toBeNull();
	});
});

describe('getGateThresholdError (#1221)', () => {
	it('returns null for a valid amount', () => {
		expect(getGateThresholdError('250')).toBeNull();
	});

	it('explains why the input is unusable', () => {
		expect(getGateThresholdError('')).toBe('Enter a threshold amount');
		expect(getGateThresholdError('abc')).toBe('Enter a valid number');
		expect(getGateThresholdError('1.5')).toBe(
			'Enter a whole number of tokens'
		);
		expect(getGateThresholdError('0')).toBe('Minimum threshold is 1 token');
	});
});

describe('content gate labels (#1207)', () => {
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
