import { useCallback, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import {
	resolveDashboardTab,
	type CreatorDashboardTab,
} from '@/components/creatorDashboard/dashboardConstants';

/**
 * Active creator dashboard tab, kept in the `?tab=` search param (#1611).
 */
export function useCreatorDashboardTabs() {
	const [searchParams, setSearchParams] = useSearchParams();
	const activeTab = resolveDashboardTab(searchParams.get('tab'));

	const setTab = useCallback(
		(value: string) => {
			setSearchParams(
				prev => {
					const next = new URLSearchParams(prev);
					next.set('tab', value);
					return next;
				},
				{ replace: true }
			);
		},
		[setSearchParams]
	);

	return { activeTab, setTab } as {
		activeTab: CreatorDashboardTab;
		setTab: (value: string) => void;
	};
}

/**
 * Checklist CTAs link to `?tab=…#section`. Client-side navigation doesn't
 * scroll to a hash by itself, and the target section only exists once its
 * tab has rendered, so scroll after render (#1248).
 */
export function useScrollToHashSection(
	activeTab: string,
	ready: boolean
): void {
	const { hash } = useLocation();
	useEffect(() => {
		if (!hash || !ready) return;
		const target = document.getElementById(hash.slice(1));
		target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
	}, [hash, activeTab, ready]);
}
