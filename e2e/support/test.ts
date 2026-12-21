import { test as base, expect } from '@playwright/test';
import { mockNetwork, type ApiLog } from './mockApi';
import { mockWallet } from './mockWallet';

/**
 * Shared test fixture: every test starts with the network mocked and the
 * mock wallet injected (#1529).
 */
export const test = base.extend<{ api: ApiLog }>({
	api: [
		async ({ context }, use) => {
			const log = await mockNetwork(context);
			await mockWallet(context);
			await use(log);
		},
		{ auto: true },
	],
});

export { expect };

/** Wallet requests recorded by the injected mock provider. */
export async function walletCalls(page: import('@playwright/test').Page) {
	return page.evaluate(() =>
		(
			window as unknown as { __e2eWalletCalls: { method: string }[] }
		).__e2eWalletCalls.map(call => call.method)
	);
}
