import { test, expect } from './fixtures.js';

const DASHBOARD = '/dashboard/Overview_of_Orders';
const DATA_URL = '**/data/superstore.parquet';

/** Opens a dashboard and waits until its 4 charts have rendered. */
async function openDashboard(page, url = DASHBOARD) {
	await page.goto(url);
	await expect(page.locator('canvas')).toHaveCount(4, { timeout: 45_000 });
	await expect(page.getByTestId('tile-loading')).toHaveCount(0, { timeout: 45_000 });
	await page.waitForTimeout(800); // let ECharts finish its first paint
}

/** Click at a relative position inside the n-th chart canvas. */
async function clickChart(page, index, xRatio, yRatio) {
	const box = await page.locator('canvas').nth(index).boundingBox();
	await page.mouse.click(box.x + box.width * xRatio, box.y + box.height * yRatio);
	await page.waitForTimeout(1200);
}

const chips = (page) => page.locator('button[aria-label^="Remove filter"]');
const CONSUMER = [1, 0.24, 0.67]; // "Consumer" bar of the segment chart
const FURNITURE = [2, 0.5, 0.67]; // "Furniture" bar of the category chart

test.describe('loading', () => {
	test('the home page shows the app without loading any data', async ({ page }) => {
		const dataRequests = [];
		page.on('request', (r) => r.url().includes('/data/') && dataRequests.push(r.url()));
		await page.goto('/');
		await expect(page.getByText('Superstores data app')).toBeVisible({ timeout: 45_000 });
		await page.waitForTimeout(1000);
		expect(dataRequests).toHaveLength(0);
	});

	test('data sources load on demand and the Data Sources page shows their status', async ({ page }) => {
		await openDashboard(page);
		await page.getByRole('link', { name: 'Data Sources' }).click(); // client-side navigation keeps the session
		await expect(page.getByTestId('source-status').first()).toHaveText('Loaded');
	});

	test('a failed data download shows an error in each tile, and Retry recovers', async ({ page }) => {
		await page.route(DATA_URL, (route) => route.abort());
		await page.goto(DASHBOARD);
		await expect(page.getByTestId('tile-error')).toHaveCount(4, { timeout: 45_000 });
		await expect(page.getByTestId('tile-error').first()).toContainText('Could not load');

		await page.unroute(DATA_URL);
		await page.getByTestId('tile-error').first().getByRole('button', { name: 'Retry' }).click();
		await expect(page.getByTestId('tile-error')).toHaveCount(3, { timeout: 45_000 });
		for (let i = 0; i < 3; i++) {
			await page.getByTestId('tile-error').first().getByRole('button', { name: 'Retry' }).click();
		}
		await expect(page.getByTestId('tile-error')).toHaveCount(0, { timeout: 45_000 });
	});

	test('"Show SQL" reveals the tile query', async ({ page }) => {
		await openDashboard(page);
		await page.getByRole('button', { name: 'Show SQL' }).first().click();
		await expect(page.getByTestId('tile-sql')).toContainText('SELECT');
	});
});

test.describe('filters', () => {
	test('clicking a bar adds a filter and clicking it again removes it', async ({ page }) => {
		await openDashboard(page);
		await clickChart(page, ...CONSUMER);
		await expect(chips(page)).toHaveCount(1);
		await expect(page.getByText('Consumer').first()).toBeVisible();

		await clickChart(page, ...CONSUMER);
		await expect(chips(page)).toHaveCount(0);
	});

	test('filters from different tiles stack, can be removed individually and cleared', async ({ page }) => {
		await openDashboard(page);
		await clickChart(page, ...CONSUMER);
		await clickChart(page, ...FURNITURE);
		await expect(chips(page)).toHaveCount(2);

		await chips(page).first().click();
		await expect(chips(page)).toHaveCount(1);

		await page.getByRole('button', { name: 'Clear all' }).click();
		await expect(chips(page)).toHaveCount(0);
	});

	test('showing the filter bar does not move the dashboard', async ({ page }) => {
		await openDashboard(page);
		const before = await page.getByTestId('tile-title').first().boundingBox();
		await clickChart(page, ...CONSUMER);
		await expect(chips(page)).toHaveCount(1);
		const after = await page.getByTestId('tile-title').first().boundingBox();
		expect(after.y).toBe(before.y);
	});

	test('filters live in the URL and are restored on reload', async ({ page }) => {
		await openDashboard(page);
		await clickChart(page, ...CONSUMER);
		await expect(chips(page)).toHaveCount(1);
		await expect(page).toHaveURL(/[?&]f=/);

		await page.reload();
		await expect(page.locator('canvas')).toHaveCount(4, { timeout: 45_000 });
		await expect(chips(page)).toHaveCount(1);
		await page.getByRole('button', { name: 'Clear all' }).click();
		await expect(page).not.toHaveURL(/[?&]f=/);
	});
});

test.describe('layout', () => {
	test('tiles stack in one column on a phone-sized screen', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openDashboard(page);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
		const boxes = await page.getByTestId('tile').evaluateAll((els) =>
			els.map((e) => ({ x: Math.round(e.getBoundingClientRect().x), w: Math.round(e.getBoundingClientRect().width) }))
		);
		expect(new Set(boxes.map((b) => b.x)).size).toBe(1); // all tiles share the same left edge
		expect(Math.min(...boxes.map((b) => b.w))).toBeGreaterThan(300);
	});

	test('the navbar buttons stay at the right edge on wide screens', async ({ page }) => {
		await page.setViewportSize({ width: 2560, height: 600 });
		await page.goto('/');
		const add = page.locator('header').getByRole('button', { name: 'Add' });
		await expect(add).toBeVisible({ timeout: 45_000 });
		const box = await add.boundingBox();
		expect(box.x + box.width).toBeGreaterThan(2560 - 120);
	});

	test('tiles show readable titles in the tile header', async ({ page }) => {
		await openDashboard(page);
		await expect(page.getByTestId('tile-title').first()).toHaveText('Evolution of # Orders');
	});
});

test.describe('editing', () => {
	test('existing dashboards can be saved from the edit page', async ({ page }) => {
		await page.goto('/dashboard/Segment_analysis/edit');
		const save = page.getByRole('button', { name: /Save Dashboard/ });
		await expect(save).toBeVisible({ timeout: 45_000 });
		await expect(save).toBeEnabled();
	});

	test('a new dashboard cannot reuse an existing name', async ({ page }) => {
		await page.goto('/dashboard/new');
		await page.getByRole('button', { name: 'Dashboard settings' }).click();
		await page.locator('#dashboard_label').fill('Segment analysis');
		await expect(page.getByText('This dashboard label already exists')).toBeVisible();
		await expect(page.getByRole('button', { name: /Save Dashboard/ })).toBeDisabled();
	});

	test('unsaved changes are indicated, and saving clears the indicator', async ({ page }) => {
		await openDashboard(page, '/dashboard/Segment_analysis/edit');
		const state = page.getByTestId('save-state');
		await expect(state).toHaveText('All changes saved');
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await expect(state).toContainText('Unsaved changes');
		await page.keyboard.press('Escape'); // close the editor that opens for the new tile
		await page.getByRole('button', { name: /Save Dashboard/ }).click();
		await expect(state).toHaveText('All changes saved');
	});

	test('a new tile opens its editor right away and shows a placeholder until configured', async ({ page }) => {
		await page.goto('/dashboard/new');
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await expect(page.getByRole('tab', { name: 'Chart' })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('tile-empty')).toBeVisible();
	});

	test('deleting a tile needs a second click to confirm', async ({ page }) => {
		await page.goto('/dashboard/new');
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('tile')).toHaveCount(1);

		await page.getByRole('button', { name: 'Delete tile' }).click();
		await expect(page.getByTestId('tile')).toHaveCount(1); // first click only asks
		await page.getByRole('button', { name: 'Confirm tile deletion' }).click();
		await expect(page.getByTestId('tile')).toHaveCount(0);
	});
});

test.describe('stability', () => {
	test('tiles do not leak listeners across navigations', async ({ page }) => {
		await openDashboard(page);
		const cdp = await page.context().newCDPSession(page);
		const count = async () => {
			const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' });
			const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
			return listeners.filter((l) => l.type === 'fullscreenchange').length;
		};
		const before = await count();
		for (let i = 0; i < 3; i++) {
			await page.getByRole('link', { name: 'Zelij' }).click(); // leave the dashboard
			await page.waitForTimeout(500);
			await page.goBack();
			await expect(page.locator('canvas')).toHaveCount(4);
			await page.waitForTimeout(1000);
		}
		expect(await count()).toBe(before);
	});
});
