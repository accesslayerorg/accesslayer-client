import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios';
import Cookies from 'js-cookie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	apiClient,
	BaseApiService,
	DEFAULT_REQUEST_TIMEOUT_MS,
} from '../api.service';

const originalAdapter = apiClient.defaults.adapter;

class TestService extends BaseApiService {
	get client() {
		return this.api;
	}
	toApiError(error: unknown) {
		return this.handleError(error);
	}
}

function fail(
	config: Parameters<AxiosAdapter>[0],
	status: number,
	code?: string
): never {
	const response = { status, data: { code }, headers: {}, config };
	throw new AxiosError(
		'failed',
		'ERR_BAD_REQUEST',
		config,
		{},
		response as unknown as AxiosResponse
	);
}

const ok = (config: Parameters<AxiosAdapter>[0]) => ({
	data: config.url,
	status: 200,
	statusText: 'OK',
	headers: {},
	config,
});

// Fake backend: requests 401 until a refresh succeeds.
function expiredSession({ refreshFails = false } = {}) {
	const state = { refreshed: false, refreshCalls: 0 };
	apiClient.defaults.adapter = async config => {
		if (config.url === '/auth/refresh') {
			state.refreshCalls += 1;
			if (refreshFails) fail(config, 401, 'TOKEN_EXPIRED');
			state.refreshed = true;
			return ok(config);
		}
		if (!state.refreshed) fail(config, 401, 'TOKEN_EXPIRED');
		return ok(config);
	};
	return state;
}

describe('apiClient', () => {
	beforeEach(() => {
		vi.stubGlobal('location', { href: '/' });
	});

	afterEach(() => {
		apiClient.defaults.adapter = originalAdapter;
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('is the instance every service uses', () => {
		expect(new TestService().client).toBe(apiClient);
		expect(new TestService().client).toBe(new TestService().client);
	});

	it('refreshes and retries for direct and service callers', async () => {
		const state = expiredSession();
		await expect(apiClient.get('/direct')).resolves.toMatchObject({
			data: '/direct',
		});
		state.refreshed = false;
		await expect(new TestService().client.get('/svc')).resolves.toMatchObject(
			{ data: '/svc' }
		);
		expect(state.refreshCalls).toBe(2);
	});

	it('shares one refresh across concurrent 401s', async () => {
		const state = expiredSession();
		const results = await Promise.all(
			['/a', '/b', '/c'].map(url => apiClient.get(url))
		);
		expect(results.map(r => r.data)).toEqual(['/a', '/b', '/c']);
		expect(state.refreshCalls).toBe(1);
	});

	it('does not refresh again for a 401 that arrives late', async () => {
		const state = expiredSession();
		const backend = apiClient.defaults.adapter as AxiosAdapter;
		let release!: () => void;
		const held = new Promise<void>(resolve => (release = resolve));
		let slowAttempts = 0;
		apiClient.defaults.adapter = async config => {
			if (config.url === '/slow' && ++slowAttempts === 1) {
				await held;
				fail(config, 401, 'TOKEN_EXPIRED');
			}
			return backend(config);
		};

		const slow = apiClient.get('/slow');
		await apiClient.get('/fast');
		release();

		await expect(slow).resolves.toMatchObject({ data: '/slow' });
		expect(state.refreshCalls).toBe(1);
	});

	it('rejects all waiters and clears the session once on failure', async () => {
		const state = expiredSession({ refreshFails: true });
		const remove = vi.spyOn(Cookies, 'remove');
		localStorage.setItem('accesslayer_user', '{}');

		const results = await Promise.allSettled([
			apiClient.get('/a'),
			apiClient.get('/b'),
		]);

		expect(results.map(r => r.status)).toEqual(['rejected', 'rejected']);
		expect(state.refreshCalls).toBe(1);
		expect(remove).toHaveBeenCalledTimes(2); // access + refresh cookie
		expect(localStorage.getItem('accesslayer_user')).toBeNull();
		expect(window.location.href).toBe('/login');
	});

	it('does not refresh on other 401s or retry more than once', async () => {
		let calls = 0;
		apiClient.defaults.adapter = async config => {
			calls += 1;
			fail(config, 401, 'INVALID_CREDENTIALS');
		};
		await expect(apiClient.get('/a')).rejects.toBeInstanceOf(AxiosError);
		expect(calls).toBe(1);

		calls = 0;
		apiClient.defaults.adapter = async config => {
			calls += 1;
			if (config.url === '/auth/refresh') return ok(config);
			fail(config, 401, 'TOKEN_EXPIRED');
		};
		await expect(apiClient.get('/a')).rejects.toBeInstanceOf(AxiosError);
		expect(calls).toBe(3); // request, refresh, one retry
	});

	it('applies a default timeout that a call can override', async () => {
		const seen: Array<number | undefined> = [];
		apiClient.defaults.adapter = async config => {
			seen.push(config.timeout);
			return ok(config);
		};
		await apiClient.get('/a');
		await apiClient.get('/b', { timeout: 5_000 });
		expect(seen).toEqual([DEFAULT_REQUEST_TIMEOUT_MS, 5_000]);
	});

	it('reports a timeout with a clear error', async () => {
		apiClient.defaults.adapter = async config => {
			throw new AxiosError(
				config.timeoutErrorMessage,
				'ETIMEDOUT',
				config,
				{}
			);
		};
		const error = await apiClient.get('/a').catch(e => e);
		expect(new TestService().toApiError(error)).toMatchObject({
			message: 'Request timed out. Please try again.',
			status: 0,
		});
	});
});
