/** Test-only DCA plans (moved out of production code, #1527). */
import type { DcaPlan } from '@/types/dca.types';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import { calculateNextRunTime } from '@/utils/dca.utils';

export const DCA_PLAN_FIXTURES: DcaPlan[] = [
	{
		id: 'dca-plan-1',
		creatorKeyId: 'alice-key',
		creatorName: 'Alice Stellar',
		creatorAvatar:
			'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop',
		wallet: 'GBZXN7PIRZGNMHGA7MUUUF4GWPY5AYPV6LY4UV2GL6VJGIQRXFDNMADI',
		amountPerPurchaseXlm: 25,
		amountPerPurchaseStroops: 25 * STROOPS_PER_XLM,
		frequency: 'daily',
		startDate: new Date(Date.now() - 7 * 86400000).toISOString(),
		endDate: null,
		totalCapXlm: 500,
		maxSlippagePercent: 1.0,
		approvedBudgetXlm: 500,
		status: 'active',
		nextRunTime: calculateNextRunTime('daily'),
		consecutiveFailures: 0,
		totalInvestedXlm: 150,
		totalQuantityBought: 12,
		averagePriceXlm: 12.5,
		runs: [
			{
				id: 'run-1',
				planId: 'dca-plan-1',
				timestamp: new Date(Date.now() - 6 * 86400000).toISOString(),
				status: 'success',
				priceXlm: 12.0,
				priceStroops: 12 * STROOPS_PER_XLM,
				quantity: 2,
				spentXlm: 24.0,
				spentStroops: 24 * STROOPS_PER_XLM,
				txHash:
					'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
			},
			{
				id: 'run-2',
				planId: 'dca-plan-1',
				timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
				status: 'success',
				priceXlm: 12.5,
				priceStroops: 12.5 * STROOPS_PER_XLM,
				quantity: 2,
				spentXlm: 25.0,
				spentStroops: 25 * STROOPS_PER_XLM,
				txHash:
					'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
			},
			{
				id: 'run-3',
				planId: 'dca-plan-1',
				timestamp: new Date(Date.now() - 4 * 86400000).toISOString(),
				status: 'skipped',
				skipReason:
					'Insufficient balance: 14 XLM available, 25 XLM required',
			},
			{
				id: 'run-4',
				planId: 'dca-plan-1',
				timestamp: new Date(Date.now() - 3 * 86400000).toISOString(),
				status: 'success',
				priceXlm: 13.0,
				priceStroops: 13 * STROOPS_PER_XLM,
				quantity: 8,
				spentXlm: 101.0,
				spentStroops: 101 * STROOPS_PER_XLM,
				txHash:
					'1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
			},
		],
		createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
		updatedAt: new Date().toISOString(),
	},
];
