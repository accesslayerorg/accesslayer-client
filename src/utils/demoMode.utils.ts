import {
	DEMO_DATA_REGISTRY,
	type DemoDataFeature,
	type DemoDataFeatureId,
	type DemoDataRegistry,
} from '@/constants/demoData';
import { env } from '@/utils/env.utils';

/**
 * Demo mode and stub-backed feature helpers (#1559).
 *
 * Demo mode comes from configuration only (`VITE_DEMO_MODE`), so nothing in
 * the UI, URL or storage can switch it on. It is never on for mainnet builds.
 */

export interface DemoModeConfig {
	/** Parsed `VITE_DEMO_MODE` flag. */
	demoModeFlag: boolean;
	/** `VITE_STELLAR_NETWORK` of the build. */
	network: string;
}

/** Demo mode is on when the flag is set, except on mainnet builds. */
export function resolveDemoMode({
	demoModeFlag,
	network,
}: DemoModeConfig): boolean {
	return demoModeFlag && network !== 'mainnet';
}

/** Whether this build runs in demo mode. */
export function isDemoModeEnabled(): boolean {
	return resolveDemoMode({
		demoModeFlag: env.VITE_DEMO_MODE,
		network: env.VITE_STELLAR_NETWORK,
	});
}

export type DemoFeatureSelector =
	DemoDataFeatureId | readonly DemoDataFeatureId[];

export interface ActiveDemoFeature extends DemoDataFeature {
	id: DemoDataFeatureId;
}

export interface DemoFeatureOptions {
	/** Defaults to {@link DEMO_DATA_REGISTRY}. */
	registry?: DemoDataRegistry;
	/** Defaults to {@link isDemoModeEnabled}. */
	demoMode?: boolean;
}

function toFeatureIds(
	selector: DemoFeatureSelector
): readonly DemoDataFeatureId[] {
	return typeof selector === 'string' ? [selector] : selector;
}

/**
 * Registry entries for the given ids, in order and without duplicates. Ids
 * with no entry (features that are connected) are skipped.
 */
export function getActiveDemoFeatures(
	selector: DemoFeatureSelector,
	registry: DemoDataRegistry = DEMO_DATA_REGISTRY
): ActiveDemoFeature[] {
	const seen = new Set<DemoDataFeatureId>();
	const active: ActiveDemoFeature[] = [];

	for (const id of toFeatureIds(selector)) {
		if (seen.has(id)) continue;
		seen.add(id);

		const feature = Object.hasOwn(registry, id) ? registry[id] : undefined;
		if (feature) active.push({ id, ...feature });
	}

	return active;
}

/** The registry entry whose `simulatedCalls` lists the contract call. */
export function findDemoFeatureForCall(
	callName: string,
	registry: DemoDataRegistry = DEMO_DATA_REGISTRY
): ActiveDemoFeature | null {
	for (const [id, feature] of Object.entries(registry)) {
		if (feature.simulatedCalls?.includes(callName)) {
			return { id, ...feature };
		}
	}

	return null;
}

/** Joins labels as "A", "A and B" or "A, B and C". */
function joinLabels(labels: readonly string[]): string {
	if (labels.length <= 1) return labels[0] ?? '';
	return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** User-facing reason shown on actions disabled by a simulated feature. */
export function buildSimulatedActionBlockedReason(
	features: readonly Pick<DemoDataFeature, 'label'>[]
): string {
	const labels = features.map(feature => feature.label);
	const verb = labels.length === 1 ? 'is' : 'are';

	return `${joinLabels(labels)} ${verb} not connected to the network yet, so this action is disabled.`;
}

export interface SimulatedActionState {
	/** Registry entries that still back the action. */
	features: ActiveDemoFeature[];
	/** True while any of those features is simulated. */
	isSimulated: boolean;
	/** True when a simulated feature moves funds and demo mode is off. */
	isBlocked: boolean;
	/** Why the action is disabled, or null when it is not. */
	blockedReason: string | null;
}

/**
 * Whether an action backed by the given features may run. Actions that move
 * funds stay disabled while simulated, unless demo mode is on.
 */
export function getSimulatedActionState(
	selector: DemoFeatureSelector,
	options: DemoFeatureOptions = {}
): SimulatedActionState {
	const features = getActiveDemoFeatures(selector, options.registry);
	const demoMode = options.demoMode ?? isDemoModeEnabled();
	const blocking = demoMode
		? []
		: features.filter(feature => feature.movesFunds);

	return {
		features,
		isSimulated: features.length > 0,
		isBlocked: blocking.length > 0,
		blockedReason:
			blocking.length > 0
				? buildSimulatedActionBlockedReason(blocking)
				: null,
	};
}

/** Thrown when a simulated action that moves funds runs outside demo mode. */
export class SimulatedActionBlockedError extends Error {
	readonly featureIds: DemoDataFeatureId[];

	constructor(features: readonly ActiveDemoFeature[]) {
		super(buildSimulatedActionBlockedReason(features));
		this.name = 'SimulatedActionBlockedError';
		this.featureIds = features.map(feature => feature.id);
	}
}

export function isSimulatedActionBlockedError(
	error: unknown
): error is SimulatedActionBlockedError {
	return error instanceof SimulatedActionBlockedError;
}

/**
 * Guard for the simulated submit paths themselves, so a disabled button is
 * not the only thing between a user and a fake transaction.
 */
export function assertSimulatedActionAllowed(
	selector: DemoFeatureSelector,
	options: DemoFeatureOptions = {}
): void {
	const state = getSimulatedActionState(selector, options);
	if (!state.isBlocked) return;

	throw new SimulatedActionBlockedError(
		state.features.filter(feature => feature.movesFunds)
	);
}

/**
 * Guard for the shared simulated contract-call helpers. Calls that no entry
 * lists are not simulated by the registry and pass through.
 */
export function assertSimulatedCallAllowed(
	callName: string,
	options: DemoFeatureOptions = {}
): void {
	const feature = findDemoFeatureForCall(callName, options.registry);
	if (!feature) return;

	assertSimulatedActionAllowed(feature.id, options);
}
