import { useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import ComparisonTray from '@/components/common/ComparisonTray';
import { useKeyComparison } from '@/hooks/useKeyComparison';
import MobileBottomNav from '@/components/common/MobileBottomNav';
import BundleCartTrigger from '@/components/bundle/BundleCartTrigger';
import BundleCartDrawer from '@/components/bundle/BundleCartDrawer';
import BatchTradeTrigger from '@/components/common/BatchTradeTrigger';
import BatchTradeDrawer from '@/components/common/BatchTradeDrawer';
import DebugDrawer from '@/components/common/DebugDrawer';
import PriceTickerBar from '@/components/ticker/PriceTickerBar';

/** Routes whose page header already renders the price ticker (#1483). */
const ROUTES_WITH_HEADER_TICKER = new Set(['/', '/creators']);

/**
 * Root layout shared by all routes.
 *
 * Renders the matched child route via <Outlet> and mounts the
 * MobileBottomNav globally so it is always available on mobile viewports
 * without each page having to include it individually.
 *
 * The bundle cart drawer (#1118) and batch trade drawer (#1155) also live
 * here so items queued from any key page stay reachable — and persist
 * across navigation — for the whole session.
 */
export default function RootLayout() {
	const [bundleCartOpen, setBundleCartOpen] = useState(false);
	const { selectedKeys, removeKey, clearKeys } = useKeyComparison();
	const { pathname } = useLocation();

	return (
		<>
			{/* Live price ticker across the app (#1483) */}
			{!ROUTES_WITH_HEADER_TICKER.has(pathname) && (
				<PriceTickerBar className="sticky top-0 z-40" />
			)}
			<Outlet />
			{/* Fixed bottom navigation bar — visible only on viewports < 768px (md:hidden) */}
			<MobileBottomNav />
			{/* Bundle cart entry point + drawer, available on every route (#1118) */}
			<BundleCartTrigger onClick={() => setBundleCartOpen(true)} />
			<BundleCartDrawer
				open={bundleCartOpen}
				onClose={() => setBundleCartOpen(false)}
			/>
			{/* Batch trade entry point + drawer, available on every route (#1155) */}
			<BatchTradeTrigger />
			<BatchTradeDrawer />
			{/* Developer debug drawer (#1447) */}
			<DebugDrawer />
			{/* Key comparison tray (#1247); the compare page has its own controls */}
			{pathname !== '/compare' && (
				<ComparisonTray
					selectedKeys={selectedKeys}
					onRemoveKey={removeKey}
					onClearAll={clearKeys}
				/>
			)}
		</>
	);
}
