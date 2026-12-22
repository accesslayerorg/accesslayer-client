import Lenis from 'lenis';
import { useEffect, useRef } from 'react';
import { Toaster } from 'react-hot-toast';
import { createBrowserRouter, RouterProvider } from 'react-router';

import AppErrorBoundary from './components/common/AppErrorBoundary';
import ContractPausedBanner from './components/common/ContractPausedBanner';
import EscapeBanner from './components/common/EscapeBanner';
import OfflineBanner from './components/common/OfflineBanner';
import InstallPrompt from './components/common/InstallPrompt';
import GlobalPauseBanner from './components/common/GlobalPauseBanner';
import PendingTransactionBanner from './components/common/PendingTransactionBanner';
import PendingFeeChangeBanner from './components/fees/PendingFeeChangeBanner';
import SessionExpiryWatcher from './components/common/SessionExpiryWatcher';
import BadgeAchievementListener from './components/common/BadgeAchievementListener';
import { useContractPausedStore } from './hooks/useContractPausedStore';
import { routes } from './routes';
import { useRouteChangeLogging } from './hooks/useRouteChangeLogging';
import { usePriceAlertMonitor } from './hooks/usePriceAlertMonitor';
import { usePushSubscription } from './hooks/usePushSubscription';
import { useWallet } from './hooks/useWallet';
import { keySplitEventService } from './services/keySplitEvents.service';
import {
	useMotionOverrideStore,
	useReducedMotion,
} from './hooks/useReducedMotion';

const router = createBrowserRouter(routes);

function App() {
	useRouteChangeLogging(router);
	usePriceAlertMonitor();
	const reducedMotion = useReducedMotion();
	const motionOverride = useMotionOverrideStore(state => state.override);
	const { address } = useWallet();
	const { disable: removeSubscription } = usePushSubscription();
	const previousAddress = useRef(address);

	// Remove the backend push subscription when the wallet signs out (#1413)
	useEffect(() => {
		const hadAddress = Boolean(previousAddress.current);
		previousAddress.current = address;
		if (!hadAddress || address) return;
		void removeSubscription();
	}, [address, removeSubscription]);

	// Handle notification clicks forwarded from the service worker (#1413)
	useEffect(() => {
		if (!('serviceWorker' in navigator)) return;
		const onMessage = (event: MessageEvent) => {
			const data = event.data as
				| { type?: string; url?: string }
				| undefined;
			if (data?.type !== 'PUSH_NOTIFICATION_CLICK' || !data.url) return;
			void router.navigate(data.url);
		};
		navigator.serviceWorker.addEventListener('message', onMessage);
		return () => {
			navigator.serviceWorker.removeEventListener('message', onMessage);
		};
	}, []);

	// Cache key splits app-wide, even while no split UI is mounted (#1151)
	useEffect(() => keySplitEventService.connect(), []);

	// Start polling contract pause state on app load (#953)
	useEffect(() => {
		const store = useContractPausedStore.getState();
		store.startPolling();
		return () => {
			store.stopPolling();
		};
	}, []);

	// Mirror the effective reduced-motion state onto <html> so the global CSS
	// can follow both the OS preference and the in-app override.
	useEffect(() => {
		const root = document.documentElement;
		root.classList.toggle('motion-reduce', reducedMotion);
		root.classList.toggle('motion-normal', motionOverride === false);
	}, [reducedMotion, motionOverride]);

	useEffect(() => {
		if (reducedMotion) return;
		const lenis = new Lenis({
			duration: 1.2,
			easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
		});
		function raf(time: number) {
			lenis.raf(time);
			requestAnimationFrame(raf);
		}
		requestAnimationFrame(raf);
		return () => lenis.destroy();
	}, [reducedMotion]);

	return (
		<AppErrorBoundary>
			{/* Full-width banner when contract emergency pause is active (#953) */}
			<ContractPausedBanner />
			<EscapeBanner />
			<OfflineBanner />
			<GlobalPauseBanner />
			<PendingTransactionBanner />
			<PendingFeeChangeBanner />
			<Toaster
				toastOptions={{
					ariaProps: {
						role: 'status',
						'aria-live': 'polite',
					},
				}}
			/>
			<SessionExpiryWatcher
				navigate={path => {
					void router.navigate(path);
				}}
			/>
			{/* Badge achievement celebrations, app-wide (#1222) */}
			<BadgeAchievementListener
				navigate={path => {
					void router.navigate(path);
				}}
			/>
			<RouterProvider router={router} />
			<InstallPrompt />
		</AppErrorBoundary>
	);
}

export default App;
