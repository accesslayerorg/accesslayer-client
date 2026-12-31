import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import { useDcaPlans } from '@/hooks/useDcaPlans';
import { queryKeys } from '@/lib/queryKeys';
import type { DcaExecutionRun, DcaPlan } from '@/types/dca.types';

const mocks = vi.hoisted(() => ({
	getPlans: vi.fn(),
	createPlan: vi.fn(),
	pausePlan: vi.fn(),
	resumePlan: vi.fn(),
	cancelPlan: vi.fn(),
	recordExecutionRun: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/dca.service', () => ({
	dcaService: {
		getPlans: mocks.getPlans,
		createPlan: mocks.createPlan,
		pausePlan: mocks.pausePlan,
		resumePlan: mocks.resumePlan,
		cancelPlan: mocks.cancelPlan,
		recordExecutionRun: mocks.recordExecutionRun,
	},
}));

vi.mock('react-hot-toast', () => ({
	default: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
	},
}));

const WALLET = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

function makePlan(overrides: Partial<DcaPlan> = {}): DcaPlan {
	return {
		id: 'plan-1',
		creatorKeyId: 'creator-key-1',
		creatorName: 'Alice',
		wallet: WALLET,
		amountPerPurchaseXlm: 10,
		amountPerPurchaseStroops: 100_000_000,
		frequency: 'daily',
		startDate: '2026-01-01T00:00:00.000Z',
		endDate: null,
		totalCapXlm: 100,
		maxSlippagePercent: 1,
		approvedBudgetXlm: 100,
		status: 'active',
		nextRunTime: '2026-01-02T00:00:00.000Z',
		consecutiveFailures: 0,
		totalInvestedXlm: 0,
		totalQuantityBought: 0,
		averagePriceXlm: 0,
		runs: [],
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z',
		...overrides,
	};
}

describe('useDcaPlans (#1568)', () => {
	beforeEach(() => {
		mocks.getPlans.mockReset();
		mocks.createPlan.mockReset();
		mocks.pausePlan.mockReset();
		mocks.resumePlan.mockReset();
		mocks.cancelPlan.mockReset();
		mocks.recordExecutionRun.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
	});

	it('loads plans for the wallet under the dca query key', async () => {
		const plan = makePlan();
		mocks.getPlans.mockResolvedValue([plan]);

		const { result, queryClient } = renderHookWithProviders(() =>
			useDcaPlans(WALLET)
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(mocks.getPlans).toHaveBeenCalledWith(WALLET);
		expect(result.current.plans).toEqual([plan]);
		expect(result.current.isError).toBe(false);
		expect(queryClient.getQueryData(queryKeys.dca.byWallet(WALLET))).toEqual([
			plan,
		]);
	});

	it('surfaces query failures', async () => {
		mocks.getPlans.mockRejectedValue(new Error('plans unavailable'));

		const { result } = renderHookWithProviders(() => useDcaPlans(WALLET));

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.plans).toEqual([]);
	});

	describe('createPlan', () => {
		const input = {
			creatorKeyId: 'creator-key-1',
			creatorName: 'Alice',
			wallet: WALLET,
			amountPerPurchaseXlm: 10,
			frequency: 'daily' as const,
		};

		it('creates a plan, invalidates the dca family and shows a success toast', async () => {
			const existing = makePlan({ id: 'plan-existing' });
			const created = makePlan({ id: 'plan-new', creatorName: 'Bob' });
			mocks.getPlans.mockResolvedValue([existing]);
			mocks.createPlan.mockResolvedValue(created);

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			let returned: DcaPlan | undefined;
			await act(async () => {
				returned = await result.current.createPlan(input);
			});

			expect(mocks.createPlan).toHaveBeenCalledWith(input);
			expect(returned).toEqual(created);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.dca.all(),
			});
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				'DCA Plan for Bob created successfully!'
			);
		});

		it('shows the error message or fallback when creation fails', async () => {
			mocks.getPlans.mockResolvedValue([]);
			mocks.createPlan.mockRejectedValue(new Error('Quota exceeded'));

			const { result } = renderHookWithProviders(() => useDcaPlans(WALLET));
			await waitFor(() => expect(result.current.isLoading).toBe(false));

			await act(async () => {
				await expect(result.current.createPlan(input)).rejects.toThrow(
					'Quota exceeded'
				);
			});
			expect(mocks.toastError).toHaveBeenLastCalledWith('Quota exceeded');

			mocks.createPlan.mockRejectedValue('bad request');
			await act(async () => {
				await expect(result.current.createPlan(input)).rejects.toBe(
					'bad request'
				);
			});
			expect(mocks.toastError).toHaveBeenLastCalledWith(
				'Failed to create DCA plan'
			);
		});

		it('exposes isCreating and prevents duplicate submissions while pending', async () => {
			mocks.getPlans.mockResolvedValue([]);
			const deferred = createDeferred<DcaPlan>();
			mocks.createPlan.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() => useDcaPlans(WALLET));
			await waitFor(() => expect(result.current.isLoading).toBe(false));

			act(() => {
				void result.current.createPlan(input);
			});
			await waitFor(() => expect(result.current.isCreating).toBe(true));

			act(() => {
				void result.current.createPlan(input);
			});
			expect(mocks.createPlan).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve(makePlan({ id: 'plan-new' }));
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isCreating).toBe(false));
		});
	});

	describe('pausePlan', () => {
		it('optimistically pauses a plan, invalidates and shows a success toast', async () => {
			const active = makePlan({ id: 'plan-1', status: 'active' });
			mocks.getPlans.mockResolvedValue([active]);
			const deferred = createDeferred<DcaPlan>();
			mocks.pausePlan.mockReturnValue(deferred.promise);

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			act(() => {
				result.current.pausePlan(active.id);
			});
			await waitFor(() => {
				const cached = queryClient.getQueryData<DcaPlan[]>(
					queryKeys.dca.byWallet(WALLET)
				);
				expect(cached?.[0].status).toBe('paused');
			});
			expect(result.current.isPausing).toBe(true);

			act(() => {
				result.current.pausePlan(active.id);
			});
			expect(mocks.pausePlan).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({ ...active, status: 'paused' });
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPausing).toBe(false));
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				'Plan for Alice paused'
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.dca.byWallet(WALLET),
			});
		});

		it('rolls back the optimistic pause and shows an error toast on failure', async () => {
			const active = makePlan({ id: 'plan-1', status: 'active' });
			mocks.getPlans.mockResolvedValue([active]);
			mocks.pausePlan.mockRejectedValue(new Error('pause rejected'));

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));

			act(() => {
				result.current.pausePlan(active.id);
			});

			await waitFor(() =>
				expect(mocks.toastError).toHaveBeenCalledWith(
					'Failed to pause plan'
				)
			);
			await waitFor(() =>
				expect(
					queryClient.getQueryData(queryKeys.dca.byWallet(WALLET))
				).toEqual([active])
			);
			expect(mocks.toastSuccess).not.toHaveBeenCalled();
		});
	});

	describe('resumePlan', () => {
		it('optimistically resumes a plan and shows a success toast', async () => {
			const paused = makePlan({ id: 'plan-1', status: 'paused' });
			mocks.getPlans.mockResolvedValue([paused]);
			mocks.resumePlan.mockResolvedValue({ ...paused, status: 'active' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			act(() => {
				result.current.resumePlan(paused.id);
			});

			await waitFor(() =>
				expect(mocks.toastSuccess).toHaveBeenCalledWith(
					'Plan for Alice resumed'
				)
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.dca.byWallet(WALLET),
			});
		});

		it('rolls back the optimistic resume and shows an error toast on failure', async () => {
			const paused = makePlan({ id: 'plan-1', status: 'paused' });
			mocks.getPlans.mockResolvedValue([paused]);
			mocks.resumePlan.mockRejectedValue(new Error('resume rejected'));

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));

			act(() => {
				result.current.resumePlan(paused.id);
			});

			await waitFor(() =>
				expect(mocks.toastError).toHaveBeenCalledWith(
					'Failed to resume plan'
				)
			);
			await waitFor(() =>
				expect(
					queryClient.getQueryData(queryKeys.dca.byWallet(WALLET))
				).toEqual([paused])
			);
		});
	});

	describe('cancelPlan', () => {
		it('optimistically cancels a plan and shows a success toast', async () => {
			const active = makePlan({ id: 'plan-1', status: 'active' });
			mocks.getPlans.mockResolvedValue([active]);
			mocks.cancelPlan.mockResolvedValue({ ...active, status: 'cancelled' });

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			act(() => {
				result.current.cancelPlan(active.id);
			});

			await waitFor(() =>
				expect(mocks.toastSuccess).toHaveBeenCalledWith(
					'Plan for Alice cancelled'
				)
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.dca.byWallet(WALLET),
			});
		});

		it('rolls back the optimistic cancel and shows an error toast on failure', async () => {
			const active = makePlan({ id: 'plan-1', status: 'active' });
			mocks.getPlans.mockResolvedValue([active]);
			mocks.cancelPlan.mockRejectedValue(new Error('cancel rejected'));

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));

			act(() => {
				result.current.cancelPlan(active.id);
			});

			await waitFor(() =>
				expect(mocks.toastError).toHaveBeenCalledWith(
					'Failed to cancel plan'
				)
			);
			await waitFor(() =>
				expect(
					queryClient.getQueryData(queryKeys.dca.byWallet(WALLET))
				).toEqual([active])
			);
		});
	});

	describe('recordRun', () => {
		const run: Omit<DcaExecutionRun, 'id' | 'planId' | 'timestamp'> = {
			status: 'success',
			priceXlm: 10,
			quantity: 1,
			spentXlm: 10,
		};

		it('records a run and invalidates the dca query', async () => {
			const active = makePlan();
			mocks.getPlans.mockResolvedValue([active]);
			mocks.recordExecutionRun.mockResolvedValue({
				plan: active,
				autoPaused: false,
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useDcaPlans(WALLET)
			);
			await waitFor(() => expect(result.current.plans).toHaveLength(1));
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.recordRun({ planId: active.id, run });
			});

			expect(mocks.recordExecutionRun).toHaveBeenCalledWith(active.id, run);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.dca.byWallet(WALLET),
			});
			expect(mocks.toastError).not.toHaveBeenCalled();
		});

		it('shows an auto-pause error toast after three failures', async () => {
			const active = makePlan();
			mocks.getPlans.mockResolvedValue([active]);
			mocks.recordExecutionRun.mockResolvedValue({
				plan: { ...active, status: 'paused' },
				autoPaused: true,
			});

			const { result } = renderHookWithProviders(() => useDcaPlans(WALLET));
			await waitFor(() => expect(result.current.plans).toHaveLength(1));

			await act(async () => {
				await result.current.recordRun({
					planId: active.id,
					run: { ...run, status: 'failed' },
				});
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				'DCA Plan for Alice was automatically paused after 3 consecutive failures.',
				{ duration: 6000 }
			);
		});

		it('propagates recording failures', async () => {
			mocks.getPlans.mockResolvedValue([]);
			mocks.recordExecutionRun.mockRejectedValue(
				new Error('plan not found')
			);

			const { result } = renderHookWithProviders(() => useDcaPlans(WALLET));
			await waitFor(() => expect(result.current.isLoading).toBe(false));

			await act(async () => {
				await expect(
					result.current.recordRun({ planId: 'missing', run })
				).rejects.toThrow('plan not found');
			});
		});
	});
});
