import { describe, expect, it } from 'vitest';
import type { DemoDataRegistry } from '@/constants/demoData';
import {
	assertSimulatedActionAllowed,
	assertSimulatedCallAllowed,
	buildSimulatedActionBlockedReason,
	findDemoFeatureForCall,
	getActiveDemoFeatures,
	getSimulatedActionState,
	isSimulatedActionBlockedError,
	resolveDemoMode,
	SimulatedActionBlockedError,
} from '@/utils/demoMode.utils';

const registry: DemoDataRegistry = {
	trading: {
		label: 'Trading',
		description: 'Orders are simulated.',
		movesFunds: true,
		simulatedCalls: ['buy_keys', 'sell_keys'],
		stubbedIn: ['src/hooks/useWallet.ts'],
	},
	staking: {
		label: 'Staking',
		description: 'Stakes are simulated.',
		movesFunds: true,
		stubbedIn: ['src/hooks/useStakingDashboard.ts'],
	},
	'sample-feed': {
		label: 'Sample feed',
		description: 'The feed is sample data.',
		movesFunds: false,
		simulatedCalls: ['post_comment'],
		stubbedIn: ['src/components/home/Feed.tsx'],
	},
};

/** The same registry after `trading` has been connected and removed. */
function withoutTrading(): DemoDataRegistry {
	const { trading: _connected, ...rest } = registry;
	return rest;
}

describe('resolveDemoMode', () => {
	it('is on only when the flag is set', () => {
		expect(resolveDemoMode({ demoModeFlag: true, network: 'testnet' })).toBe(
			true
		);
		expect(resolveDemoMode({ demoModeFlag: false, network: 'testnet' })).toBe(
			false
		);
	});

	it('is never on for mainnet builds', () => {
		expect(resolveDemoMode({ demoModeFlag: true, network: 'mainnet' })).toBe(
			false
		);
	});
});

describe('getActiveDemoFeatures', () => {
	it('returns registry entries with their ids, in order', () => {
		expect(
			getActiveDemoFeatures(['sample-feed', 'trading'], registry).map(
				feature => feature.id
			)
		).toEqual(['sample-feed', 'trading']);
	});

	it('accepts a single id', () => {
		expect(getActiveDemoFeatures('staking', registry)).toEqual([
			{ id: 'staking', ...registry.staking },
		]);
	});

	it('skips ids with no entry and duplicates', () => {
		expect(
			getActiveDemoFeatures(
				['trading', 'connected-feature', 'trading', 'toString'],
				registry
			).map(feature => feature.id)
		).toEqual(['trading']);
	});
});

describe('findDemoFeatureForCall', () => {
	it('finds the entry that lists the contract call', () => {
		expect(findDemoFeatureForCall('sell_keys', registry)?.id).toBe('trading');
	});

	it('returns null for calls no entry lists', () => {
		expect(findDemoFeatureForCall('transfer', registry)).toBeNull();
	});
});

describe('buildSimulatedActionBlockedReason', () => {
	it('names every blocking feature', () => {
		expect(buildSimulatedActionBlockedReason([{ label: 'Trading' }])).toBe(
			'Trading is not connected to the network yet, so this action is disabled.'
		);
		expect(
			buildSimulatedActionBlockedReason([
				{ label: 'Trading' },
				{ label: 'Staking' },
				{ label: 'Tips' },
			])
		).toBe(
			'Trading, Staking and Tips are not connected to the network yet, so this action is disabled.'
		);
	});
});

describe('getSimulatedActionState', () => {
	it('blocks fund-moving features outside demo mode', () => {
		const state = getSimulatedActionState('trading', {
			registry,
			demoMode: false,
		});

		expect(state.isSimulated).toBe(true);
		expect(state.isBlocked).toBe(true);
		expect(state.blockedReason).toBe(
			'Trading is not connected to the network yet, so this action is disabled.'
		);
	});

	it('lets fund-moving features run in demo mode', () => {
		const state = getSimulatedActionState('trading', {
			registry,
			demoMode: true,
		});

		expect(state.isSimulated).toBe(true);
		expect(state.isBlocked).toBe(false);
		expect(state.blockedReason).toBeNull();
	});

	it('never blocks features that do not move funds', () => {
		const state = getSimulatedActionState('sample-feed', {
			registry,
			demoMode: false,
		});

		expect(state.isSimulated).toBe(true);
		expect(state.isBlocked).toBe(false);
	});

	it('only names the fund-moving features in the reason', () => {
		const state = getSimulatedActionState(['sample-feed', 'staking'], {
			registry,
			demoMode: false,
		});

		expect(state.blockedReason).toBe(
			'Staking is not connected to the network yet, so this action is disabled.'
		);
	});

	it('stops blocking once the entry is deleted from the registry', () => {
		const state = getSimulatedActionState('trading', {
			registry: withoutTrading(),
			demoMode: false,
		});

		expect(state).toEqual({
			features: [],
			isSimulated: false,
			isBlocked: false,
			blockedReason: null,
		});
	});
});

describe('assertSimulatedActionAllowed', () => {
	it('throws a SimulatedActionBlockedError outside demo mode', () => {
		let caught: unknown;
		try {
			assertSimulatedActionAllowed('trading', { registry, demoMode: false });
		} catch (error) {
			caught = error;
		}

		expect(caught).toBeInstanceOf(SimulatedActionBlockedError);
		expect(isSimulatedActionBlockedError(caught)).toBe(true);
		expect((caught as SimulatedActionBlockedError).featureIds).toEqual([
			'trading',
		]);
		expect((caught as Error).name).toBe('SimulatedActionBlockedError');
	});

	it('passes in demo mode, for data-only features and for connected features', () => {
		expect(() =>
			assertSimulatedActionAllowed('trading', { registry, demoMode: true })
		).not.toThrow();
		expect(() =>
			assertSimulatedActionAllowed('sample-feed', {
				registry,
				demoMode: false,
			})
		).not.toThrow();
		expect(() =>
			assertSimulatedActionAllowed('trading', {
				registry: withoutTrading(),
				demoMode: false,
			})
		).not.toThrow();
	});
});

describe('assertSimulatedCallAllowed', () => {
	it('blocks simulated calls of fund-moving features outside demo mode', () => {
		expect(() =>
			assertSimulatedCallAllowed('buy_keys', { registry, demoMode: false })
		).toThrow(SimulatedActionBlockedError);
	});

	it('passes calls no entry lists and calls of data-only features', () => {
		expect(() =>
			assertSimulatedCallAllowed('transfer', { registry, demoMode: false })
		).not.toThrow();
		expect(() =>
			assertSimulatedCallAllowed('post_comment', {
				registry,
				demoMode: false,
			})
		).not.toThrow();
	});

	it('passes once the feature is deleted from the registry', () => {
		expect(() =>
			assertSimulatedCallAllowed('buy_keys', {
				registry: withoutTrading(),
				demoMode: false,
			})
		).not.toThrow();
	});
});
