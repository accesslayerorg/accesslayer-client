import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import {
	useAutoInvestHistory,
	useAutoInvestRules,
	useAutoInvestSettings,
	useCreateAutoInvestRule,
	useDeleteAutoInvestRule,
	useToggleAutoInvestRule,
	useUpdateAutoInvestRule,
	useUpdateAutoInvestSettings,
} from '@/hooks/useAutoInvest';
import { queryKeys } from '@/lib/queryKeys';
import type {
	AutoInvestHistory,
	AutoInvestRule,
	AutoInvestSettings,
} from '@/types/autoInvest';

const mocks = vi.hoisted(() => ({
	getRules: vi.fn(),
	createRule: vi.fn(),
	updateRule: vi.fn(),
	deleteRule: vi.fn(),
	toggleRule: vi.fn(),
	getHistory: vi.fn(),
	getSettings: vi.fn(),
	updateSettings: vi.fn(),
}));

vi.mock('@/services/autoInvest.service', () => ({
	autoInvestService: {
		getRules: mocks.getRules,
		createRule: mocks.createRule,
		updateRule: mocks.updateRule,
		deleteRule: mocks.deleteRule,
		toggleRule: mocks.toggleRule,
		getHistory: mocks.getHistory,
		getSettings: mocks.getSettings,
		updateSettings: mocks.updateSettings,
	},
}));

const RULE: AutoInvestRule = {
	id: 'rule-1',
	name: 'Stable creators',
	enabled: true,
	category: 'Art',
	minRating: 4,
	maxPrice: 50,
	maxPerKey: 5,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
};

const newRule: Omit<AutoInvestRule, 'id' | 'createdAt' | 'updatedAt'> = {
	name: 'New rule',
	enabled: true,
	maxPrice: 25,
	maxPerKey: 2,
};

const HISTORY: AutoInvestHistory = {
	id: 'history-1',
	ruleId: RULE.id,
	ruleName: RULE.name,
	creatorKeyId: 'creator-key-1',
	creatorKeyTitle: 'Creator Key',
	amountXlm: 10,
	executedAt: '2026-01-02T00:00:00.000Z',
	status: 'success',
};

const SETTINGS: AutoInvestSettings = {
	balanceThreshold: 20,
	paused: false,
};

describe('auto-invest hooks (#1568)', () => {
	beforeEach(() => {
		mocks.getRules.mockReset();
		mocks.createRule.mockReset();
		mocks.updateRule.mockReset();
		mocks.deleteRule.mockReset();
		mocks.toggleRule.mockReset();
		mocks.getHistory.mockReset();
		mocks.getSettings.mockReset();
		mocks.updateSettings.mockReset();
	});

	describe('queries', () => {
		it('loads auto-invest rules under the rules query key', async () => {
			mocks.getRules.mockResolvedValue([RULE]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAutoInvestRules()
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.getRules).toHaveBeenCalledOnce();
			expect(queryClient.getQueryData(queryKeys.autoInvest.rules())).toEqual(
				[RULE]
			);
		});

		it('surfaces rule query failures', async () => {
			mocks.getRules.mockRejectedValue(new Error('rules failed'));

			const { result } = renderHookWithProviders(() => useAutoInvestRules());

			await waitFor(() => expect(result.current.isError).toBe(true));
		});

		it('loads auto-invest history with the requested limit', async () => {
			mocks.getHistory.mockResolvedValue([HISTORY]);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAutoInvestHistory(25)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.getHistory).toHaveBeenCalledWith(25);
			expect(
				queryClient.getQueryData(queryKeys.autoInvest.history(25))
			).toEqual([HISTORY]);
		});

		it('uses the default history limit and surfaces history failures', async () => {
			mocks.getHistory.mockRejectedValue(new Error('history failed'));

			const { result } = renderHookWithProviders(() =>
				useAutoInvestHistory()
			);

			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(mocks.getHistory).toHaveBeenCalledWith(50);
		});

		it('loads auto-invest settings and surfaces failures', async () => {
			mocks.getSettings.mockResolvedValue(SETTINGS);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAutoInvestSettings()
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(
				queryClient.getQueryData(queryKeys.autoInvest.settings())
			).toEqual(SETTINGS);
		});

		it('surfaces settings query failures', async () => {
			mocks.getSettings.mockRejectedValue(new Error('settings failed'));

			const { result } = renderHookWithProviders(() =>
				useAutoInvestSettings()
			);

			await waitFor(() => expect(result.current.isError).toBe(true));
		});
	});

	describe('rule mutations', () => {
		it('creates a rule, invalidates rules and blocks duplicate pending submissions', async () => {
			const deferred = createDeferred<AutoInvestRule>();
			mocks.createRule.mockReturnValue(deferred.promise);

			const { result, queryClient } = renderHookWithProviders(() =>
				useCreateAutoInvestRule()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			act(() => {
				result.current.mutate(newRule);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(newRule);
			});
			expect(mocks.createRule).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve(RULE);
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.autoInvest.rules(),
			});
		});

		it('propagates rule creation failures', async () => {
			mocks.createRule.mockRejectedValue(new Error('invalid rule'));

			const { result, queryClient } = renderHookWithProviders(() =>
				useCreateAutoInvestRule()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(result.current.mutateAsync(newRule)).rejects.toThrow(
					'invalid rule'
				);
			});
			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(invalidateSpy).not.toHaveBeenCalled();
		});

		it('updates a rule, invalidates rules and propagates failures', async () => {
			const updated = { ...RULE, name: 'Updated rule' };
			mocks.updateRule.mockResolvedValue(updated);

			const { result, queryClient } = renderHookWithProviders(() =>
				useUpdateAutoInvestRule()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync({
					ruleId: RULE.id,
					updates: { name: 'Updated rule' },
				});
			});

			expect(mocks.updateRule).toHaveBeenCalledWith(RULE.id, {
				name: 'Updated rule',
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.autoInvest.rules(),
			});

			mocks.updateRule.mockRejectedValue(new Error('update failed'));
			await act(async () => {
				await expect(
					result.current.mutateAsync({
						ruleId: RULE.id,
						updates: { maxPrice: 0 },
					})
				).rejects.toThrow('update failed');
			});
		});

		it('deletes a rule, invalidates rules and propagates failures', async () => {
			mocks.deleteRule.mockResolvedValue(undefined);

			const { result, queryClient } = renderHookWithProviders(() =>
				useDeleteAutoInvestRule()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(RULE.id);
			});

			expect(mocks.deleteRule).toHaveBeenCalledWith(RULE.id);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.autoInvest.rules(),
			});

			mocks.deleteRule.mockRejectedValue(new Error('delete failed'));
			await act(async () => {
				await expect(result.current.mutateAsync('missing')).rejects.toThrow(
					'delete failed'
				);
			});
		});

		it('toggles a rule, invalidates rules and propagates failures', async () => {
			mocks.toggleRule.mockResolvedValue({ ...RULE, enabled: false });

			const { result, queryClient } = renderHookWithProviders(() =>
				useToggleAutoInvestRule()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync({
					ruleId: RULE.id,
					enabled: false,
				});
			});

			expect(mocks.toggleRule).toHaveBeenCalledWith(RULE.id, false);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.autoInvest.rules(),
			});

			mocks.toggleRule.mockRejectedValue(new Error('toggle failed'));
			await act(async () => {
				await expect(
					result.current.mutateAsync({ ruleId: RULE.id, enabled: true })
				).rejects.toThrow('toggle failed');
			});
		});
	});

	describe('settings mutation', () => {
		it('updates settings and invalidates the settings query', async () => {
			mocks.updateSettings.mockResolvedValue({ ...SETTINGS, paused: true });

			const { result, queryClient } = renderHookWithProviders(() =>
				useUpdateAutoInvestSettings()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync({ paused: true });
			});

			expect(mocks.updateSettings).toHaveBeenCalledWith({ paused: true });
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.autoInvest.settings(),
			});
		});

		it('propagates settings update failures without invalidating', async () => {
			mocks.updateSettings.mockRejectedValue(
				new Error('settings update failed')
			);

			const { result, queryClient } = renderHookWithProviders(() =>
				useUpdateAutoInvestSettings()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(
					result.current.mutateAsync({ balanceThreshold: 100 })
				).rejects.toThrow('settings update failed');
			});
			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(invalidateSpy).not.toHaveBeenCalled();
		});
	});
});
