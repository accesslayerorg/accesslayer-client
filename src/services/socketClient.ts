/**
 * The one place in the app that opens WebSockets (#1534).
 *
 * Services, hooks and components subscribe to an endpoint here instead of
 * constructing a socket. The client owns everything that used to be repeated
 * per consumer:
 *
 * - one shared connection per endpoint, opened for the first subscriber and
 *   closed with the last;
 * - reference-counted server topics, re-sent after every reconnect;
 * - reconnects with jittered exponential backoff;
 * - pausing while the browser is offline, and while the tab is hidden for
 *   subscriptions that opt in.
 */

/** Connection lifecycle of one endpoint. */
export type SocketStatus =
	/** Nothing is subscribed, or the endpoint can never connect. */
	| 'disabled'
	| 'connecting'
	| 'connected'
	| 'reconnecting'
	/** Deliberately closed while offline or hidden; resumes by itself. */
	| 'paused';

/** Minimal structural typing so tests can inject a fake socket. */
export interface WebSocketLike {
	readyState: number;
	send(data: string): void;
	close(): void;
	onopen: ((event: unknown) => void) | null;
	onmessage: ((event: { data: unknown }) => void) | null;
	onclose: ((event: unknown) => void) | null;
	onerror: ((event: unknown) => void) | null;
}

export type WebSocketFactory = (url: string) => WebSocketLike;

export interface SocketSubscription {
	/** Receives every JSON frame on the endpoint, already parsed. */
	onMessage: (data: unknown) => void;
	/** Server-side topic to subscribe to, for feeds that need one. */
	topic?: string;
	/**
	 * Lets this subscription lapse while the tab is hidden. Only appropriate
	 * when a later frame supersedes the missed ones (e.g. price ticks), since
	 * frames sent in the meantime are lost. Defaults to false.
	 */
	pauseWhenHidden?: boolean;
}

export interface SocketClientOptions {
	/** Defaults to the browser `WebSocket`, when the runtime has one. */
	createWebSocket?: WebSocketFactory;
	/** Jitter source in [0, 1). Defaults to `Math.random`. */
	random?: () => number;
}

type StatusListener = (status: SocketStatus) => void;

const OPEN_STATE = 1;

/** Backoff ceiling doubles from 1s up to 30s between attempts. */
export const RECONNECT_BASE_DELAY_MS = 1_000;
export const RECONNECT_MAX_DELAY_MS = 30_000;

/** Grace period so quick tab switches do not churn connections. */
export const HIDDEN_PAUSE_DELAY_MS = 30_000;

/**
 * Delay before reconnect `attempt` (0-based). Half of the backoff is fixed and
 * half random, so clients dropped together do not all return together.
 */
export function getReconnectDelay(attempt: number, random: number): number {
	const ceiling = Math.min(
		RECONNECT_BASE_DELAY_MS * 2 ** attempt,
		RECONNECT_MAX_DELAY_MS
	);
	return ceiling / 2 + (ceiling / 2) * random;
}

/**
 * Canonical absolute `ws(s)://` form of an endpoint, used as the sharing key.
 * Relative and `http(s)` URLs are resolved against the page. Returns null when
 * the value cannot be a WebSocket URL.
 */
export function resolveSocketUrl(url?: string | null): string | null {
	const trimmed = url?.trim();
	if (!trimmed) return null;

	try {
		const base =
			typeof window !== 'undefined' ? window.location.href : undefined;
		const resolved = new URL(trimmed, base);
		if (resolved.protocol === 'http:') resolved.protocol = 'ws:';
		if (resolved.protocol === 'https:') resolved.protocol = 'wss:';
		if (resolved.protocol !== 'ws:' && resolved.protocol !== 'wss:') {
			return null;
		}
		resolved.hash = ''; // WebSocket URLs may not carry a fragment.
		return resolved.href;
	} catch {
		return null;
	}
}

function isOffline(): boolean {
	return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** One endpoint: its subscribers and at most one live socket. */
class EndpointConnection {
	readonly subscriptions = new Set<SocketSubscription>();
	readonly statusListeners = new Set<StatusListener>();
	status: SocketStatus = 'disabled';

	private socket: WebSocketLike | null = null;
	/** Topics the server currently has for this socket. */
	private readonly sentTopics = new Set<string>();
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private reconnectAttempts = 0;
	private readonly url: string;
	private readonly createWebSocket: WebSocketFactory;
	private readonly random: () => number;
	private readonly isHidden: () => boolean;

	constructor(
		url: string,
		createWebSocket: WebSocketFactory,
		random: () => number,
		isHidden: () => boolean
	) {
		this.url = url;
		this.createWebSocket = createWebSocket;
		this.random = random;
		this.isHidden = isHidden;
	}

	/**
	 * Brings the socket in line with the current subscribers and page state.
	 * Every change funnels through here, so there is one set of rules for when
	 * a socket exists and which topics it carries.
	 */
	sync(): void {
		const hidden = this.isHidden();
		const active = [...this.subscriptions].filter(
			subscription => !(hidden && subscription.pauseWhenHidden)
		);

		if (active.length === 0 || isOffline()) {
			this.syncTopics(new Set());
			this.close();
			this.setStatus(this.subscriptions.size === 0 ? 'disabled' : 'paused');
			return;
		}

		if (this.socket) {
			this.syncTopics(
				new Set(active.flatMap(({ topic }) => (topic ? [topic] : [])))
			);
		} else if (this.reconnectTimer === null) {
			this.open();
		}
	}

	private open(): void {
		let socket: WebSocketLike;
		try {
			socket = this.createWebSocket(this.url);
		} catch {
			this.scheduleReconnect();
			return;
		}
		this.socket = socket;

		socket.onopen = () => {
			this.reconnectAttempts = 0;
			// `sentTopics` is empty for a new socket, so this (re)subscribes all.
			this.sync();
			if (this.socket === socket) this.setStatus('connected');
		};
		socket.onmessage = event => this.dispatch(event.data);
		// `onclose` always follows an error; reconnect logic lives there.
		socket.onerror = null;
		socket.onclose = () => {
			this.detach();
			this.scheduleReconnect();
		};

		this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
	}

	private dispatch(raw: unknown): void {
		let data: unknown;
		try {
			data = JSON.parse(String(raw));
		} catch {
			return; // Ignore frames that are not JSON.
		}

		for (const subscription of [...this.subscriptions]) {
			// An earlier handler may have removed this one.
			if (!this.subscriptions.has(subscription)) continue;
			try {
				subscription.onMessage(data);
			} catch (error) {
				// One faulty consumer must not starve the others on the socket.
				console.error('Error in WebSocket message handler:', error);
			}
		}
	}

	private syncTopics(wanted: Set<string>): void {
		if (this.socket?.readyState !== OPEN_STATE) return;
		for (const topic of [...this.sentTopics]) {
			if (wanted.has(topic)) continue;
			this.sentTopics.delete(topic);
			this.socket.send(JSON.stringify({ op: 'unsubscribe', topic }));
		}
		for (const topic of wanted) {
			if (this.sentTopics.has(topic)) continue;
			this.sentTopics.add(topic);
			this.socket.send(JSON.stringify({ op: 'subscribe', topic }));
		}
	}

	private scheduleReconnect(): void {
		const delay = getReconnectDelay(this.reconnectAttempts, this.random());
		this.reconnectAttempts += 1;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			this.sync();
		}, delay);
		this.setStatus('reconnecting');
	}

	/** Forgets the current socket so its late events are ignored. */
	private detach(): WebSocketLike | null {
		const socket = this.socket;
		this.socket = null;
		this.sentTopics.clear();
		if (socket) {
			socket.onopen = null;
			socket.onmessage = null;
			socket.onclose = null;
			socket.onerror = null;
		}
		return socket;
	}

	private close(): void {
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.reconnectAttempts = 0;
		this.detach()?.close();
	}

	private setStatus(next: SocketStatus): void {
		if (this.status === next) return;
		this.status = next;
		[...this.statusListeners].forEach(listener => listener(next));
	}
}

export class SocketClient {
	private readonly connections = new Map<string, EndpointConnection>();
	private readonly options: SocketClientOptions;
	private hidden = false;
	private hiddenTimer: ReturnType<typeof setTimeout> | null = null;
	private isWatchingPage = false;

	constructor(options: SocketClientOptions = {}) {
		this.options = options;
	}

	/** Whether `url` is usable and the runtime can open sockets. */
	canConnect(url?: string | null): boolean {
		return (
			resolveSocketUrl(url) !== null &&
			(this.options.createWebSocket !== undefined ||
				typeof WebSocket !== 'undefined')
		);
	}

	/**
	 * Subscribes to `url`, sharing its connection with every other subscriber.
	 * Returns the unsubscribe fn, which closes the socket once it is idle. A
	 * no-op when the endpoint is unset or cannot connect.
	 */
	subscribe(
		url: string | null | undefined,
		subscription: SocketSubscription
	): () => void {
		const endpoint = resolveSocketUrl(url);
		if (!endpoint || !this.canConnect(url)) return () => {};

		// Copied so subscribing the same object twice counts as two.
		const entry = { ...subscription };
		const connection = this.getConnection(endpoint);
		connection.subscriptions.add(entry);
		this.updatePageListeners();
		connection.sync();

		return () => {
			if (!connection.subscriptions.delete(entry)) return;
			connection.sync();
			this.release(endpoint);
		};
	}

	getStatus(url?: string | null): SocketStatus {
		const endpoint = resolveSocketUrl(url);
		return (endpoint && this.connections.get(endpoint)?.status) || 'disabled';
	}

	/**
	 * Reports the status of `url` now and on every change. Observing alone does
	 * not open a connection.
	 */
	subscribeStatus(
		url: string | null | undefined,
		listener: StatusListener
	): () => void {
		const endpoint = resolveSocketUrl(url);
		if (!endpoint) {
			listener('disabled');
			return () => {};
		}

		const entry: StatusListener = status => listener(status);
		const connection = this.getConnection(endpoint);
		connection.statusListeners.add(entry);
		listener(connection.status);

		return () => {
			connection.statusListeners.delete(entry);
			this.release(endpoint);
		};
	}

	private getConnection(endpoint: string): EndpointConnection {
		let connection = this.connections.get(endpoint);
		if (!connection) {
			connection = new EndpointConnection(
				endpoint,
				this.options.createWebSocket ??
					(target => new WebSocket(target) as unknown as WebSocketLike),
				this.options.random ?? Math.random,
				() => this.hidden
			);
			this.connections.set(endpoint, connection);
		}
		return connection;
	}

	private release(endpoint: string): void {
		const connection = this.connections.get(endpoint);
		if (
			connection &&
			connection.subscriptions.size === 0 &&
			connection.statusListeners.size === 0
		) {
			this.connections.delete(endpoint);
		}
		this.updatePageListeners();
	}

	private syncAll = (): void => {
		[...this.connections.values()].forEach(connection => connection.sync());
	};

	private handleVisibilityChange = (): void => {
		this.clearHiddenTimer();
		if (document.visibilityState === 'hidden') {
			this.hiddenTimer = setTimeout(() => {
				this.hiddenTimer = null;
				this.hidden = true;
				this.syncAll();
			}, HIDDEN_PAUSE_DELAY_MS);
		} else if (this.hidden) {
			this.hidden = false;
			this.syncAll();
		}
	};

	private clearHiddenTimer(): void {
		if (this.hiddenTimer === null) return;
		clearTimeout(this.hiddenTimer);
		this.hiddenTimer = null;
	}

	/** Watches online/visibility state only while something is subscribed. */
	private updatePageListeners(): void {
		if (typeof window === 'undefined') return;
		const isNeeded = [...this.connections.values()].some(
			connection => connection.subscriptions.size > 0
		);
		if (isNeeded === this.isWatchingPage) return;
		this.isWatchingPage = isNeeded;

		if (isNeeded) {
			window.addEventListener('online', this.syncAll);
			window.addEventListener('offline', this.syncAll);
			document.addEventListener(
				'visibilitychange',
				this.handleVisibilityChange
			);
			this.handleVisibilityChange();
		} else {
			window.removeEventListener('online', this.syncAll);
			window.removeEventListener('offline', this.syncAll);
			document.removeEventListener(
				'visibilitychange',
				this.handleVisibilityChange
			);
			this.clearHiddenTimer();
			this.hidden = false;
		}
	}
}

/** App-wide client. Everything shares it, so endpoints are never duplicated. */
export const socketClient = new SocketClient();
