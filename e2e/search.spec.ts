import { expect, test } from './support/test';
import { CREATOR_FIXTURES } from './fixtures/api.fixtures';

test.describe('search (#1529)', () => {
	test('search results page finds a creator key', async ({ page, api }) => {
		const creator = CREATOR_FIXTURES[2];
		await page.goto(`/search?q=${encodeURIComponent('nour')}`);
		await expect(page.getByText(creator.title).first()).toBeVisible();
		expect(
			api.requests.some(request =>
				['/search', '/keys/search', '/courses'].includes(request.path)
			)
		).toBe(true);
	});

	test('header search accepts a query', async ({ page, isMobile }) => {
		test.skip(
			isMobile,
			'The header search box is collapsed on small screens.'
		);
		await page.goto('/');
		const search = page.getByPlaceholder(/search keys, creators/i).first();
		await search.fill('lena');
		await expect(search).toHaveValue('lena');
	});
});
