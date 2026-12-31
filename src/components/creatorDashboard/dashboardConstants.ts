/** Tabs of the creator dashboard (#1611). Values are part of the `?tab=` URL. */
export const CREATOR_DASHBOARD_TABS = [
	{ label: 'Overview', value: 'overview' },
	{ label: 'Revenue', value: 'revenue' },
	{ label: 'Settings', value: 'settings' },
	{ label: 'Roles', value: 'roles' },
	{ label: 'Governance', value: 'governance' },
	{ label: 'Merge Keys', value: 'merge' },
	{ label: 'Snapshots', value: 'snapshots' },
] as const;

export type CreatorDashboardTab =
	(typeof CREATOR_DASHBOARD_TABS)[number]['value'];

/** Shared card style for dashboard sections. */
export const DASHBOARD_CARD_CLASS =
	'rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8';

/**
 * Resolves the active tab from the `tab` search param. The legacy
 * `?tab=whitelist` link opens Settings, where the whitelist lives.
 */
export function resolveDashboardTab(
	requested: string | null
): CreatorDashboardTab {
	if (requested === 'whitelist') return 'settings';
	return CREATOR_DASHBOARD_TABS.some(tab => tab.value === requested)
		? (requested as CreatorDashboardTab)
		: 'overview';
}

/** Connected wallet address as returned by wagmi's `useAccount`. */
export type DashboardWalletAddress = `0x${string}` | undefined;
