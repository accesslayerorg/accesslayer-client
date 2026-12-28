import { ApiError } from '@/services/api.service';

/** True when the backend does not serve the endpoint (not found or not implemented). */
export function isEndpointUnavailable(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		(error.status === 404 || error.status === 501)
	);
}
