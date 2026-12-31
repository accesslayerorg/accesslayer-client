import { describe, expect, it } from 'vitest';
import {
	TEST_VECTORS,
	calculateBreakEvenPrice,
	calculateMaxPosition,
	calculateProceeds,
	generateOutcomesTable,
	validatePositionSize,
} from '@/utils/positionCalculator.utils';

describe('positionCalculator utilities (#1702)', () => {
	it('matches all exported TEST_VECTORS', () => {
		expect(TEST_VECTORS.length).toBeGreaterThan(0);

		for (const vector of TEST_VECTORS) {
			if ('expectedBreakEven' in vector && vector.expectedBreakEven !== undefined) {
				expect(
					calculateBreakEvenPrice(
						vector.currentPrice,
						vector.protocolFee,
						vector.creatorFee
					)
				).toBeCloseTo(vector.expectedBreakEven);
			}

			if ('expectedQuantity' in vector && vector.expectedQuantity !== undefined) {
				expect(
					calculateMaxPosition(
						vector.capital,
						vector.riskPercent,
						vector.stopPrice,
						vector.currentPrice
					)
				).toBeCloseTo(vector.expectedQuantity);
			}

			if ('expectedProceeds' in vector && vector.expectedProceeds !== undefined) {
				expect(
					calculateProceeds(
						vector.quantity,
						vector.exitPrice,
						vector.protocolFee,
						vector.creatorFee
					)
				).toBeCloseTo(vector.expectedProceeds);
			}
		}
	});

	it('returns 0 from calculateMaxPosition when stopPrice >= currentPrice', () => {
		expect(calculateMaxPosition(1000, 2, 10, 10)).toBe(0);
		expect(calculateMaxPosition(1000, 2, 12, 10)).toBe(0);
	});

	it('generates an outcomes table across 11 exit price points', () => {
		const outcomes = generateOutcomesTable(
			{
				capital: 1000,
				riskPercentage: 2,
				currentPrice: 10,
				plannedExitPrice: 20,
			},
			100,
			0.01,
			0.01
		);

		expect(outcomes).toHaveLength(11);
		expect(outcomes[0].exitPrice).toBe(10);
		expect(outcomes[10].exitPrice).toBe(20);
		expect(outcomes[10].proceeds).toBeCloseTo(1980);
		expect(outcomes[10].profitLoss).toBeCloseTo(980);
		expect(outcomes[10].returnPercent).toBeCloseTo(98);
	});

	it('validates position size against key supply threshold', () => {
		expect(validatePositionSize(5, 100)).toEqual({ valid: true, message: '' });
		const large = validatePositionSize(6, 100);
		expect(large.valid).toBe(true);
		expect(large.message).toContain('6.0% of supply');
	});
});
