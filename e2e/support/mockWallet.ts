import type { BrowserContext } from '@playwright/test';
import { E2E_WALLET_ADDRESS } from '../fixtures/api.fixtures';

/**
 * Injects a mock EIP-1193 provider as `window.ethereum` (used by wagmi's
 * injected connector) and a stub Freighter object, so wallet flows run
 * without a browser extension or a real wallet. Every request the dapp sends
 * is recorded on `window.__e2eWalletCalls` for assertions.
 */
export async function mockWallet(
	context: BrowserContext,
	{ address = E2E_WALLET_ADDRESS, chainId = 84532 } = {}
): Promise<void> {
	await context.addInitScript(
		({ address, chainIdHex }) => {
			type Listener = (...args: unknown[]) => void;
			const listeners = new Map<string, Set<Listener>>();
			const calls: { method: string; params?: unknown }[] = [];
			let connected = false;

			const emit = (event: string, ...args: unknown[]) => {
				listeners.get(event)?.forEach(listener => listener(...args));
			};

			const provider = {
				isMetaMask: true,
				isE2EMock: true,
				async request({
					method,
					params,
				}: {
					method: string;
					params?: unknown;
				}) {
					calls.push({ method, params });
					switch (method) {
						case 'eth_requestAccounts':
							connected = true;
							emit('connect', { chainId: chainIdHex });
							emit('accountsChanged', [address]);
							return [address];
						case 'eth_accounts':
							return connected ? [address] : [];
						case 'eth_chainId':
							return chainIdHex;
						case 'net_version':
							return String(parseInt(chainIdHex, 16));
						case 'wallet_switchEthereumChain':
						case 'wallet_addEthereumChain':
						case 'wallet_watchAsset':
							return null;
						case 'wallet_requestPermissions':
						case 'wallet_getPermissions':
							return [{ parentCapability: 'eth_accounts' }];
						case 'personal_sign':
						case 'eth_signTypedData_v4':
							return `0x${'11'.repeat(65)}`;
						case 'eth_sendTransaction':
							return `0x${'ab'.repeat(32)}`;
						case 'eth_getBalance':
							return '0xde0b6b3a7640000';
						case 'eth_blockNumber':
							return '0x1';
						case 'eth_estimateGas':
							return '0x5208';
						case 'eth_gasPrice':
						case 'eth_maxPriorityFeePerGas':
							return '0x3b9aca00';
						default:
							return null;
					}
				},
				on(event: string, listener: Listener) {
					if (!listeners.has(event)) listeners.set(event, new Set());
					listeners.get(event)!.add(listener);
					return provider;
				},
				removeListener(event: string, listener: Listener) {
					listeners.get(event)?.delete(listener);
					return provider;
				},
			};

			Object.defineProperty(window, 'ethereum', {
				value: provider,
				configurable: true,
			});
			Object.defineProperty(window, '__e2eWalletCalls', { value: calls });
			// Stellar Freighter stub: present but never allowed, so nothing
			// tries to reach the real extension.
			Object.defineProperty(window, 'freighter', {
				value: { isConnected: false, isAllowed: false },
				configurable: true,
			});
			window.dispatchEvent(new Event('ethereum#initialized'));
		},
		{ address, chainIdHex: `0x${chainId.toString(16)}` }
	);
}
