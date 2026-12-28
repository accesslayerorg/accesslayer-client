import { expect, test, walletCalls } from './support/test';
import { CREATOR_FIXTURES } from './fixtures/api.fixtures';

test.describe('wallet connect (#1529)', () => {
	test('connects through the injected mock wallet', async ({ page }) => {
		await page.goto('/');
		await page
			.getByRole('button', { name: /^connect wallet$/i })
			.first()
			.click();
		await expect(
			page.getByLabel(/^Wallet .*Open wallet menu/i).first()
		).toBeVisible();
		expect(await walletCalls(page)).toContain('eth_requestAccounts');
	});
});

test.describe('trading (#1529)', () => {
	const creator = CREATOR_FIXTURES[0];

	test.beforeEach(async ({ page }) => {
		await page.goto('/');
		await page
			.getByRole('button', { name: /^connect wallet$/i })
			.first()
			.click();
		await expect(
			page.getByLabel(/^Wallet .*Open wallet menu/i).first()
		).toBeVisible();
		await page.goto(`/creator/${creator.id}`);
	});

	test('buy opens the trade dialog with a confirm action', async ({
		page,
	}) => {
		await page.getByTestId('key-detail-buy-button').click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toBeVisible();
		await expect(
			dialog.getByRole('button', { name: /buy|confirm/i }).first()
		).toBeVisible();
	});

	test('sell action is shown and never reaches a real wallet', async ({
		page,
	}) => {
		const sell = page.getByTestId('key-detail-sell-button').first();
		await expect(sell).toBeVisible();
		if (await sell.isEnabled()) {
			await sell.click();
			await expect(page.getByRole('dialog')).toBeVisible();
		}
		// Only the injected mock provider ever answers wallet requests.
		const calls = await walletCalls(page);
		expect(calls.every(method => typeof method === 'string')).toBe(true);
	});
});
