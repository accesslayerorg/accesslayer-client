import { createElement, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { env } from '@/utils/env.utils';
import { usePriceAlerts } from '@/hooks/usePriceAlerts';
import { priceAlertStorage } from '@/lib/priceAlertStorage';
import PriceAlertToast from '@/components/common/PriceAlertToast';
import { socketClient } from '@/services/socketClient';

// ---------------------------------------------------------------------------
// WebSocket price message shape
// ---------------------------------------------------------------------------

interface PriceMessage {
	creatorId: string;
	priceStroops: number;
}

function isPriceMessage(value: unknown): value is PriceMessage {
	return (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as Record<string, unknown>).creatorId === 'string' &&
		typeof (value as Record<string, unknown>).priceStroops === 'number'
	);
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export interface UsePriceAlertMonitorResult {
	isConnected: boolean;
}

export function usePriceAlertMonitor(): UsePriceAlertMonitorResult {
	const alerts = usePriceAlerts(state => state.alerts);
	const alertsRef = useRef(alerts);
	const [isConnected, setIsConnected] = useState(false);

	// Keep alertsRef current so the WebSocket message handler always sees the
	// latest alerts without resubscribing on every change.
	useEffect(() => {
		alertsRef.current = alerts;
	}, [alerts]);

	useEffect(() => {
		const wsBase = env.VITE_BACKEND_URL.replace(/^http/, 'ws');
		const url = `${wsBase}/ws/prices`;

		function handleMessage(data: unknown) {
			if (!isPriceMessage(data)) return;

			const { creatorId, priceStroops } = data;
			const relevantAlerts = alertsRef.current.filter(
				a => a.creatorId === creatorId && a.active !== false
			);

			for (const alert of relevantAlerts) {
				const crossed =
					alert.direction === 'above'
						? priceStroops >= alert.thresholdStroops
						: priceStroops <= alert.thresholdStroops;

				if (!crossed) continue;

				// Capture stable references for the closure.
				const firedAlert = alert;
				const firedPrice = priceStroops;

				toast.custom(
					t =>
						createElement(PriceAlertToast, {
							t,
							alert: firedAlert,
							triggeredPriceStroops: firedPrice,
						}),
					{ duration: 8000, id: `price-alert-${firedAlert.id}` }
				);

				priceAlertStorage.markTriggered(alert.id);

				// Sync the Zustand store so lastTriggeredAt is reflected immediately.
				usePriceAlerts.setState(state => ({
					alerts: state.alerts.map(a =>
						a.id === alert.id
							? { ...a, lastTriggeredAt: new Date().toISOString() }
							: a
					),
				}));
			}
		}

		const unsubscribeStatus = socketClient.subscribeStatus(url, status =>
			setIsConnected(status === 'connected')
		);
		// Not paused while hidden: alerts matter most when the tab is in the
		// background, and a missed crossing is never replayed.
		const unsubscribe = socketClient.subscribe(url, {
			onMessage: handleMessage,
		});

		return () => {
			unsubscribeStatus();
			unsubscribe();
		};
		// Intentionally runs once: alertsRef keeps the alert snapshot fresh
		// without resubscribing on every change.
	}, []);

	return { isConnected };
}
