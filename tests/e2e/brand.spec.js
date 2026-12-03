import { test, expect } from './fixtures.js';

const css = (page, expr) => page.evaluate((e) => getComputedStyle(document.documentElement).getPropertyValue(e).trim(), expr);

test.describe('brand identity', () => {
	test('the home page leads with the brand hero: logo, thin wordmark, green tagline', async ({ page }) => {
		await page.goto('/');
		const hero = page.getByTestId('brand-hero');
		await expect(hero).toBeVisible({ timeout: 45_000 });
		await expect(hero.getByTestId('brand-title')).toHaveText('Zelij');
		await expect(hero.getByText('BI-as-Code')).toBeVisible();
		await expect(hero.locator('img[src$="zelij_logo.svg"]')).toBeVisible();
		// the hero keeps the banner's black field in light mode too
		const bg = await hero.evaluate((e) => getComputedStyle(e).backgroundColor);
		expect(bg).toBe('rgb(7, 10, 16)');
		// the tagline is the brand green, set in the serif face
		const tag = await hero.getByText('BI-as-Code').evaluate((e) => ({ color: getComputedStyle(e).color, font: getComputedStyle(e).fontFamily }));
		expect(tag.color).toBe('rgb(52, 168, 81)');
		expect(tag.font).toContain('Crimson Pro');
	});

	test('design tokens carry the brand colours (light and dark)', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByTestId('brand-hero')).toBeVisible({ timeout: 45_000 });
		expect(await css(page, '--brand-blue')).toBe('#1642a9');
		expect(await css(page, '--brand-green')).toBe('#34a851');
		expect(await css(page, '--primary')).toBe('#1642a9'); // light mode primary = logo blue

		await page.evaluate(() => document.documentElement.classList.add('dark'));
		expect(await css(page, '--background')).toBe('#070a10'); // the banner's black
		const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
		expect(bodyBg).toBe('rgb(7, 10, 16)');
		expect(await css(page, '--primary')).toBe('#4f83f0'); // brighter blue for contrast on black
	});

	test('header: thin wordmark, green primary action, brand-coloured mode accents', async ({ page }) => {
		await page.goto('/dashboard/Executive_summary');
		await expect(page.getByTestId('kpi-value').first()).toBeVisible({ timeout: 45_000 });

		const wordmark = page.locator('header .brand-wordmark');
		await expect(wordmark).toHaveText('Zelij');
		expect(await wordmark.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Josefin Sans');

		const add = page.locator('header').getByRole('button', { name: 'Add' });
		expect(await add.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(52, 168, 81)');

		// Analyze = logo green accent, Build = tile blue accent
		await expect(page.locator('header')).toHaveCSS('box-shadow', /rgb\(52, 168, 81\)/);
		await page.getByTestId('mode-switch').getByRole('tab', { name: 'Build' }).click();
		await expect(page.getByRole('button', { name: /Save Dashboard/ })).toBeVisible();
		await expect(page.locator('header')).toHaveCSS('box-shadow', /rgb\(22, 66, 169\)/); // animates over 0.3s
	});

	test('list cards get the blue tile edge', async ({ page }) => {
		await page.goto('/data_sources');
		const card = page.locator('a.card [data-slot="card"]').first();
		await expect(card).toBeVisible({ timeout: 45_000 });
		expect(await card.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe('rgb(22, 66, 169)');
	});

	test('editor buttons use the tinted brand colours, not neutral grey', async ({ page }) => {
		await page.goto('/dashboard/new');
		const save = page.getByRole('button', { name: 'Add Tile' });
		await expect(save).toBeVisible({ timeout: 45_000 });
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await page.getByRole('tab', { name: 'Text' }).click();
		await page.getByLabel('Text tile content').fill('x');
		const primary = page.getByRole('button', { name: 'Save text' });
		await expect(primary).toBeEnabled();
		// secondary buttons use the tinted brand blue, not neutral grey
		const bg = await primary.evaluate((e) => getComputedStyle(e).backgroundColor);
		expect(bg).not.toBe('rgb(245, 245, 245)');
	});
});
