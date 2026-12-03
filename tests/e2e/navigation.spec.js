import { test, expect } from './fixtures.js';

test.describe('navigation', () => {
	test('the home page lists data apps, dashboards and data sources', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByText('Superstores data app')).toBeVisible({ timeout: 45_000 });
		const dashboards = page.getByTestId('home-dashboards');
		await expect(dashboards.getByText('Executive summary')).toBeVisible();
		await expect(dashboards.getByText('Overview of Orders')).toBeVisible();
		await expect(page.getByTestId('home-sources').getByText('Superstores Orders')).toBeVisible();

		await dashboards.getByText('Segment analysis').click();
		await expect(page).toHaveURL(/\/dashboard\/Segment_analysis$/);
	});

	test('breadcrumbs show where you are and link back', async ({ page }) => {
		await page.goto('/data_app/Superstores_data_app/dashboard/Executive_summary/edit');
		const crumbs = page.getByTestId('breadcrumbs');
		await expect(crumbs).toBeVisible({ timeout: 45_000 });
		await expect(crumbs).toContainText('Superstores data app');
		await expect(crumbs).toContainText('Executive summary');
		await expect(crumbs.getByText('Build')).toHaveAttribute('aria-current', 'page');

		await crumbs.getByRole('link', { name: 'Executive summary' }).click();
		await expect(page).toHaveURL(/\/dashboard\/Executive_summary$/);
		await page.getByTestId('breadcrumbs').getByRole('link', { name: 'Superstores data app' }).click();
		await expect(page).toHaveURL(/\/data_app\/Superstores_data_app$/);
		await page.getByRole('link', { name: 'Home' }).click();
		await expect(page.getByTestId('brand-hero')).toBeVisible();
		await expect(page.getByTestId('breadcrumbs')).toHaveCount(0);
	});

	test('data source pages have breadcrumbs too', async ({ page }) => {
		await page.goto('/data_sources/superstores_orders');
		await expect(page.getByTestId('breadcrumbs')).toContainText('Superstores Orders', { timeout: 45_000 });
		await page.getByTestId('breadcrumbs').getByRole('link', { name: 'Data sources' }).click();
		await expect(page).toHaveURL(/\/data_sources$/);
	});

	test('unknown pages show the branded not-found page', async ({ page }) => {
		await page.goto('/this/does/not/exist');
		await expect(page.getByTestId('brand-title')).toHaveText('Page not found', { timeout: 45_000 });
		await page.getByRole('link', { name: 'Back to home' }).click();
		await expect(page.getByTestId('brand-hero')).toBeVisible();
	});
});
