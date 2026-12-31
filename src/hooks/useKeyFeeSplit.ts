import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchKeyFeeSplit } from '@/services/keyFeeSplit.service';
import type { FeeSplitConfig } from '@/utils/feeSplit.utils';

function isAbortError(error: unknown): boolean {
	return (
		(error instanceof DOMException && error.name === 'AbortError') ||
		(typeof error === 'object' &&
			error !== null &&
			'name' in error &&
			(error as { name?: string }).name === 'CanceledError') ||
		(typeof error === 'object' &&
			error !== null &&
			'code' in error &&
			(error as { code?: string }).code === 'ERR_CANCELED')
	);
}

/**
 * Fetches the key's fee split from `GET /keys/:id/fee-split` while the trade
 * confirmation modal is open (#1671). Fails soft: the caller can show an
 * inline error with retry, and a closed modal cancels the request.
 */
export function useKeyFeeSplit(
	keyId: string | null | undefined,
	enabled: boolean
) {
	const [config, setConfig] = useState<FeeSplitConfig | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [reloadKey, setReloadKey] = useState(0);
	const abortRef = useRef<AbortController | null>(null);

	useEffect(() => {
		abortRef.current?.abort();
		abortRef.current = null;

		if (!enabled || !keyId) {
			setIsLoading(false);
			setError(null);
			return;
		}

		const controller = new AbortController();
		abortRef.current = controller;
		setConfig(null);
		setIsLoading(true);
		setError(null);

		fetchKeyFeeSplit(keyId, { signal: controller.signal })
			.then(result => {
				if (controller.signal.aborted) return;
				setConfig(result);
				setIsLoading(false);
			})
			.catch((err: unknown) => {
				if (controller.signal.aborted || isAbortError(err)) return;
				setError(
					err instanceof Error
						? err.message
						: 'Failed to load the fee split'
				);
				setIsLoading(false);
			});

		return () => controller.abort();
	}, [keyId, enabled, reloadKey]);

	const retry = useCallback(() => {
		setReloadKey(previous => previous + 1);
	}, []);

	return { config, isLoading, error, retry };
}
