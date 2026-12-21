import { safeLocalStorage } from '@/lib/storage';
import { BaseApiService } from './api.service';
import type { CreateDcaPlanInput, DcaExecutionRun, DcaPlan } from '@/types/dca.types';
import {
	calculateApprovedBudget,
	calculateNextRunTime,
	recalculatePlanStats,
	checkConsecutiveFailureAutoPause,
} from '@/utils/dca.utils';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import { assertSimulatedActionAllowed } from '@/utils/demoMode.utils';

const STORAGE_KEY = 'accesslayer_dca_plans';

/**
 * Ids of the sample plans that earlier builds seeded into storage (#1527).
 * They are stripped from stored plans so users never see invented plans.
 */
export const LEGACY_MOCK_DCA_PLAN_IDS: readonly string[] = ['dca-plan-1'];

export class DcaService extends BaseApiService {
	/** Plans the user created on this device; never seeded with samples. */
	private loadStoredPlans(): DcaPlan[] {
		if (typeof window === 'undefined') return [];
		try {
			const item = safeLocalStorage.getItem(STORAGE_KEY);
			if (!item) return [];
			const parsed: unknown = JSON.parse(item);
			if (!Array.isArray(parsed)) {
				safeLocalStorage.removeItem(STORAGE_KEY);
				return [];
			}
			const plans = parsed as DcaPlan[];
			const real = plans.filter(
				plan => !LEGACY_MOCK_DCA_PLAN_IDS.includes(plan.id)
			);
			if (real.length !== plans.length) {
				// Clear sample plans persisted by earlier builds.
				this.savePlans(real);
			}
			return real;
		} catch {
			return [];
		}
	}

	private savePlans(plans: DcaPlan[]): void {
		if (typeof window === 'undefined') return;
		try {
			safeLocalStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
		} catch {
			// silent fallback
		}
	}

	async getPlans(wallet?: string): Promise<DcaPlan[]> {
		const plans = this.loadStoredPlans();
		if (!wallet) return plans;
		return plans.filter(p => p.wallet.toLowerCase() === wallet.toLowerCase());
	}

	async createPlan(input: CreateDcaPlanInput): Promise<DcaPlan> {
		// Plans never reach the network yet, so new ones only start in demo
		// mode (#1559).
		assertSimulatedActionAllowed('dca-plans');
		const { approvedBudgetXlm } = calculateApprovedBudget({
			amountPerPurchaseXlm: input.amountPerPurchaseXlm,
			frequency: input.frequency,
			endDate: input.endDate,
			totalCapXlm: input.totalCapXlm,
		});

		const newPlan: DcaPlan = {
			id: `dca-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
			creatorKeyId: input.creatorKeyId,
			creatorName: input.creatorName,
			creatorAvatar: input.creatorAvatar,
			wallet: input.wallet,
			amountPerPurchaseXlm: input.amountPerPurchaseXlm,
			amountPerPurchaseStroops: Math.round(input.amountPerPurchaseXlm * STROOPS_PER_XLM),
			frequency: input.frequency,
			startDate: new Date().toISOString(),
			endDate: input.endDate ?? null,
			totalCapXlm: input.totalCapXlm ?? null,
			maxSlippagePercent: input.maxSlippagePercent ?? 1.0,
			approvedBudgetXlm: input.approvedBudgetXlm ?? approvedBudgetXlm,
			status: 'active',
			nextRunTime: calculateNextRunTime(input.frequency),
			consecutiveFailures: 0,
			totalInvestedXlm: 0,
			totalQuantityBought: 0,
			averagePriceXlm: 0,
			runs: [],
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		};

		const plans = this.loadStoredPlans();
		const updated = [newPlan, ...plans];
		this.savePlans(updated);
		return newPlan;
	}

	async pausePlan(planId: string): Promise<DcaPlan> {
		const plans = this.loadStoredPlans();
		const index = plans.findIndex(p => p.id === planId);
		if (index === -1) throw new Error(`Plan ${planId} not found`);

		plans[index] = {
			...plans[index],
			status: 'paused',
			updatedAt: new Date().toISOString(),
		};
		this.savePlans(plans);
		return plans[index];
	}

	async resumePlan(planId: string): Promise<DcaPlan> {
		assertSimulatedActionAllowed('dca-plans');
		const plans = this.loadStoredPlans();
		const index = plans.findIndex(p => p.id === planId);
		if (index === -1) throw new Error(`Plan ${planId} not found`);

		plans[index] = {
			...plans[index],
			status: 'active',
			consecutiveFailures: 0, // Reset failures on manual resume
			nextRunTime: calculateNextRunTime(plans[index].frequency),
			updatedAt: new Date().toISOString(),
		};
		this.savePlans(plans);
		return plans[index];
	}

	async cancelPlan(planId: string): Promise<DcaPlan> {
		const plans = this.loadStoredPlans();
		const index = plans.findIndex(p => p.id === planId);
		if (index === -1) throw new Error(`Plan ${planId} not found`);

		plans[index] = {
			...plans[index],
			status: 'cancelled',
			updatedAt: new Date().toISOString(),
		};
		this.savePlans(plans);
		return plans[index];
	}

	async recordExecutionRun(
		planId: string,
		run: Omit<DcaExecutionRun, 'id' | 'planId' | 'timestamp'>
	): Promise<{ plan: DcaPlan; autoPaused: boolean }> {
		const plans = this.loadStoredPlans();
		const index = plans.findIndex(p => p.id === planId);
		if (index === -1) throw new Error(`Plan ${planId} not found`);

		const fullRun: DcaExecutionRun = {
			...run,
			id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			planId,
			timestamp: new Date().toISOString(),
		};

		const existingRuns = [...plans[index].runs, fullRun];
		const stats = recalculatePlanStats(existingRuns);

		let autoPaused = false;
		let nextStatus = plans[index].status;

		// Automatically pause after 3 consecutive failures (#1470)
		if (checkConsecutiveFailureAutoPause(stats.consecutiveFailures, 3)) {
			nextStatus = 'paused';
			autoPaused = true;
		}

		plans[index] = {
			...plans[index],
			...stats,
			runs: existingRuns,
			status: nextStatus,
			nextRunTime: nextStatus === 'active' ? calculateNextRunTime(plans[index].frequency) : plans[index].nextRunTime,
			updatedAt: new Date().toISOString(),
		};

		this.savePlans(plans);
		return { plan: plans[index], autoPaused };
	}
}

export const dcaService = new DcaService();
