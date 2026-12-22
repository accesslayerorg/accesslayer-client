import { useEffect, useRef } from 'react';

interface RouteObserver {
	state: { location: { pathname: string } };
	subscribe: (
		listener: (state: { location: { pathname: string } }) => void
	) => () => void;
}

export function useRouteChangeLogging(router: RouteObserver) {
	const previousRoute = useRef<string | null>(null);
	const lastNavCompletedAt = useRef<number | null>(null);
	const isFirstNav = useRef(true);

	useEffect(() => {
		// Vitest sets MODE to 'test' by default; skip logging in that environment.
		if (import.meta.env.MODE === 'test') return;

		const logRoute = (toRoute: string) => {
			if (!isFirstNav.current && previousRoute.current === toRoute) return;

			const now = performance.now();
			console.debug('[route-change]', {
				from_route: isFirstNav.current ? null : previousRoute.current,
				to_route: toRoute,
				time_since_last_nav_ms:
					lastNavCompletedAt.current === null
						? null
						: Math.round(now - lastNavCompletedAt.current),
			});

			isFirstNav.current = false;
			previousRoute.current = toRoute;
			lastNavCompletedAt.current = now;
		};

		logRoute(router.state.location.pathname);

		return router.subscribe(state => {
			logRoute(state.location.pathname);
		});
	}, [router]);
}