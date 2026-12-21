import {
	SocketClient,
	type WebSocketLike,
} from '@/services/socketClient';

/** Client end of one mocked connection, driven by {@link MockSocketServer}. */
export class MockSocket implements WebSocketLike {
	readyState = 0;
	sent: string[] = [];
	closed = false;
	onopen: ((event: unknown) => void) | null = null;
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onclose: ((event: unknown) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	readonly url: string;

	constructor(url: string) {
		this.url = url;
	}

	send(data: string): void {
		if (this.readyState !== 1) throw new Error('Socket is not open');
		this.sent.push(data);
	}

	close(): void {
		this.closed = true;
		this.readyState = 3;
	}

	/** Server accepts the connection. */
	open(): void {
		this.readyState = 1;
		this.onopen?.(null);
	}

	/** Server sends a JSON frame. */
	emit(message: unknown): void {
		this.onmessage?.({ data: JSON.stringify(message) });
	}

	/** Connection is lost without the client asking. */
	drop(): void {
		this.readyState = 3;
		this.onclose?.(null);
	}

	/** Topics the server holds after applying every received frame. */
	get topics(): string[] {
		const topics = new Set<string>();
		for (const frame of this.sent) {
			const { op, topic } = JSON.parse(frame) as {
				op: string;
				topic: string;
			};
			if (op === 'subscribe') topics.add(topic);
			else topics.delete(topic);
		}
		return [...topics];
	}
}

/**
 * In-memory WebSocket server. Records every connection made to it, so tests
 * can drive the lifecycle and assert how many sockets were opened.
 */
export class MockSocketServer {
	readonly sockets: MockSocket[] = [];

	readonly connect = (url: string): MockSocket => {
		const socket = new MockSocket(url);
		this.sockets.push(socket);
		return socket;
	};

	/** A client wired to this server, without reconnect jitter by default. */
	createClient(random: () => number = () => 1): SocketClient {
		return new SocketClient({ createWebSocket: this.connect, random });
	}

	/** Most recent connection. */
	get latest(): MockSocket {
		const socket = this.sockets[this.sockets.length - 1];
		if (!socket) throw new Error('No client has connected');
		return socket;
	}

	/** Connections the client has not closed or lost. */
	get live(): MockSocket[] {
		return this.sockets.filter(socket => socket.readyState !== 3);
	}
}
