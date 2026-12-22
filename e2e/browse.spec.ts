import { expect, test } from './support/test';
import { CREATOR_FIXTURES } from './fixtures/api.fixtures';

test.describe('browsing (#1529)', () => {
	test('home page renders trending creators from the API', async ({
		page,
		api,
	}) => {
		await page.goto('/');
		await expect(page).toHaveTitle(/Access\s*Layer/i);
		await expect(
			page.getByText(CREATOR_FIXTURES[0].title).first()
		).toBeVisible();
		expect(api.requests.some(request => request.path === '/courses')).toBe(
			true
		);
	});

	test('marketplace lists creator keys', async ({ page }) => {
		await page.goto('/marketplace');
		await expect(
			page.getByText(CREATOR_FIXTURES[1].title).first()
		).toBeVisible();
	});
});

test.describe('creator detail (#1529)', () => {
	test('shows the key and its buy action', async ({ page }) => {
		const creator = CREATOR_FIXTURES[0];
		await page.goto(`/creator/${creator.id}`);
		await expect(page.getByText(creator.title).first()).toBeVisible();
		await expect(page.getByTestId('key-detail-buy-button')).toBeVisible();
	});

	test('unknown keys show a not-found state instead of crashing', async ({
		page,
	}) => {
		await page.goto('/creator/does-not-exist');
		await expect(page.locator('body')).not.toContainText(
			'Something went wrong',
			{
				timeout: 5_000,
			}
		);
	});
});
