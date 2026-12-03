import { test, expect } from './fixtures.js';

const DASHBOARD = '/dashboard/Overview_of_Orders';

async function openDashboard(page, url = DASHBOARD) {
	await page.goto(url);
	await expect(page.locator('canvas')).toHaveCount(4, { timeout: 45_000 });
	await expect(page.getByTestId('tile-loading')).toHaveCount(0, { timeout: 45_000 });
	await page.waitForTimeout(800);
}

async function clickChart(page, index, xRatio, yRatio, options = {}) {
	const box = await page.locator('canvas').nth(index).boundingBox();
	await page.mouse.click(box.x + box.width * xRatio, box.y + box.height * yRatio, options);
	await page.waitForTimeout(1200);
}

const chips = (page) => page.locator('button[aria-label^="Remove filter"]');
const CONSUMER = [1, 0.24, 0.67];

async function addDashboardNote(page, text, { kind, tags } = {}) {
	await page.getByTestId('add-dashboard-note').click();
	const composer = page.getByTestId('note-composer');
	await expect(composer).toBeVisible();
	if (kind) await composer.getByRole('radio', { name: kind }).click();
	await composer.getByLabel('Note text').fill(text);
	if (tags) await composer.getByLabel('Tags').fill(tags);
	await composer.getByRole('button', { name: 'Save note' }).click();
	await expect(composer).toBeHidden();
}

test.beforeEach(async ({ page }) => {
	// every test starts with an empty notebook
	await page.addInitScript(() => {
		if (!sessionStorage.getItem('zelij_e2e_reset')) {
			localStorage.removeItem('zelij_notes');
			sessionStorage.setItem('zelij_e2e_reset', '1');
		}
	});
});

test.describe('Build | Analyze modes', () => {
	test('the header switches between Build and Analyze, with an accent per mode', async ({ page }) => {
		await openDashboard(page);
		const modeSwitch = page.getByTestId('mode-switch');
		await expect(modeSwitch).toHaveAttribute('data-mode', 'analyze');
		await expect(page.locator('header')).toHaveAttribute('data-mode', 'analyze');

		await modeSwitch.getByRole('tab', { name: 'Build' }).click();
		await expect(page).toHaveURL(/\/dashboard\/Overview_of_Orders\/edit$/);
		await expect(page.getByTestId('mode-switch')).toHaveAttribute('data-mode', 'build');
		await expect(page.getByRole('button', { name: /Save Dashboard/ })).toBeVisible();

		await page.getByTestId('mode-switch').getByRole('tab', { name: 'Analyze' }).click();
		await expect(page).toHaveURL(/\/dashboard\/Overview_of_Orders$/);
		await expect(page.getByTestId('open-notebook')).toBeVisible();
	});

	test('a new dashboard can only be built until it is saved', async ({ page }) => {
		await page.goto('/dashboard/new');
		const analyze = page.getByTestId('mode-switch').getByRole('tab', { name: 'Analyze' });
		await expect(analyze).toHaveAttribute('aria-disabled', 'true');
	});

	test('Build has no note buttons; Analyze has them', async ({ page }) => {
		await openDashboard(page, DASHBOARD + '/edit');
		await expect(page.getByTestId('add-note')).toHaveCount(0);
		await openDashboard(page);
		await expect(page.getByTestId('add-note')).toHaveCount(4);
	});
});

test.describe('notes', () => {
	test('add a dashboard note, find it in the notebook, and it survives a reload', async ({ page }) => {
		await openDashboard(page);
		await addDashboardNote(page, 'Orders peak in **February**', { kind: 'Hypothesis', tags: 'seasonality, q1' });
		await expect(page.getByTestId('note-count')).toHaveText('1');

		await page.getByTestId('open-notebook').click();
		const card = page.getByTestId('note-card');
		await expect(card).toHaveCount(1);
		await expect(card).toContainText('Hypothesis');
		await expect(card.locator('strong')).toHaveText('February'); // markdown is rendered
		await expect(card).toContainText('#seasonality');

		await page.reload();
		await expect(page.locator('canvas')).toHaveCount(4, { timeout: 45_000 });
		await expect(page.getByTestId('note-count')).toHaveText('1');
	});

	test('a tile note captures the active filters and a chart image, and "Open view" restores them', async ({ page }) => {
		await openDashboard(page);
		await clickChart(page, ...CONSUMER);
		await expect(chips(page)).toHaveCount(1);

		await page.getByTestId('add-note').nth(2).click(); // the category tile
		const composer = page.getByTestId('note-composer');
		await expect(composer.getByTestId('note-context')).toContainText('Segment = Consumer');
		await expect(composer.getByAltText('Chart at the time of the note')).toBeVisible();
		await composer.getByLabel('Note text').fill('Consumers dominate every category');
		await composer.getByRole('button', { name: 'Save note' }).click();

		await page.getByRole('button', { name: 'Clear all' }).click();
		await expect(chips(page)).toHaveCount(0);

		await page.getByTestId('open-notebook').click();
		await page.getByTestId('note-restore').click();
		await expect(chips(page)).toHaveCount(1);
		await expect(page.getByText('Consumer').first()).toBeVisible();
		await expect(page).toHaveURL(/[?&]f=/);
	});

	test('right-clicking a data point opens a note about that point', async ({ page }) => {
		await openDashboard(page);
		await clickChart(page, 1, 0.24, 0.67, { button: 'right' }); // "Consumer" bar
		const composer = page.getByTestId('note-composer');
		await expect(composer).toBeVisible();
		await expect(composer.getByTestId('note-context')).toContainText('Segment = Consumer (selected point)');
		await composer.getByLabel('Note text').fill('Largest segment');
		await composer.getByRole('button', { name: 'Save note' }).click();
		await expect(composer).toBeHidden();
		await expect(chips(page)).toHaveCount(0); // a right-click must not also filter
	});

	test('notes can be edited, resolved and deleted (with confirmation)', async ({ page }) => {
		await openDashboard(page);
		await addDashboardNote(page, 'First version');
		await page.getByTestId('open-notebook').click();
		const card = page.getByTestId('note-card');

		await card.getByRole('button', { name: 'Edit note' }).click();
		await page.getByLabel('Note text').fill('Second version');
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(card).toContainText('Second version');

		await card.getByRole('button', { name: 'Mark resolved' }).click();
		await expect(card).toContainText('resolved');

		await card.getByRole('button', { name: 'Delete note' }).click();
		await expect(card).toHaveCount(1); // first click only asks
		await card.getByRole('button', { name: 'Confirm note deletion' }).click();
		await expect(page.getByTestId('notes-empty')).toBeVisible();
	});

	test('notes can be exported as JSON and Markdown and re-imported', async ({ page }) => {
		await openDashboard(page);
		await addDashboardNote(page, 'Exportable insight', { kind: 'Decision', tags: 'report' });
		await page.getByTestId('open-notebook').click();

		const [json] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-json').click()]);
		expect(json.suggestedFilename()).toMatch(/^zelij-notes-Overview_of_Orders-\d{4}-\d{2}-\d{2}\.json$/);
		const jsonPath = await json.path();
		const fs = await import('node:fs');
		const exported = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
		expect(exported.notes).toHaveLength(1);
		expect(exported.notes[0]).toMatchObject({ text: 'Exportable insight', kind: 'decision', tags: ['report'] });

		const [md] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-md').click()]);
		const markdown = fs.readFileSync(await md.path(), 'utf8');
		expect(markdown).toContain('# Analysis notes: Overview_of_Orders');
		expect(markdown).toContain('Exportable insight');
		expect(markdown).toContain('#report');

		// delete, then import the JSON back
		await page.getByRole('button', { name: 'Delete note' }).click();
		await page.getByRole('button', { name: 'Confirm note deletion' }).click();
		await expect(page.getByTestId('notes-empty')).toBeVisible();
		await page.getByTestId('import-input').setInputFiles(jsonPath);
		await expect(page.getByTestId('note-card')).toHaveCount(1);
	});

	test('notes can be filtered by search and type', async ({ page }) => {
		await openDashboard(page);
		await addDashboardNote(page, 'Why did orders drop?', { kind: 'Question' });
		await addDashboardNote(page, 'West is growing', { kind: 'Observation' });
		await page.getByTestId('open-notebook').click();
		await expect(page.getByTestId('note-card')).toHaveCount(2);

		await page.getByLabel('Search notes').fill('drop');
		await expect(page.getByTestId('note-card')).toHaveCount(1);
		await page.getByLabel('Search notes').fill('');
		await page.getByTestId('notebook').getByRole('button', { name: /Observation/ }).click();
		await expect(page.getByTestId('note-card')).toHaveCount(1);
		await expect(page.getByTestId('note-card')).toContainText('West is growing');
	});

	test('note text cannot inject HTML', async ({ page }) => {
		await openDashboard(page);
		await addDashboardNote(page, '<img src=x onerror="window.__pwned=1"> <script>window.__pwned=2</script>');
		await page.getByTestId('open-notebook').click();
		await expect(page.getByTestId('note-card')).toContainText('<img src=x');
		expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
	});
});

test.describe('KPI and text tiles', () => {
	test('a text tile and a KPI tile can be added, configured and rendered', async ({ page }) => {
		await page.goto('/dashboard/new');
		await page.getByRole('button', { name: 'Dashboard settings' }).click();
		await page.locator('#dashboard_label').fill('E2E KPI board');
		await page.keyboard.press('Escape');

		// text tile
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await page.getByRole('tab', { name: 'Text' }).click();
		await page.getByLabel('Text tile content').fill('# Hello analysts\nSome **context**');
		await page.getByRole('button', { name: 'Save text' }).click(); // closes the editor
		await expect(page.getByTestId('text-tile')).toContainText('Hello analysts');
		await expect(page.getByTestId('text-tile').locator('strong')).toHaveText('context');

		// KPI tile
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await page.getByRole('tab', { name: 'KPI' }).click();
		const editor = page.getByTestId('kpi-editor');
		await editor.getByLabel('Label').fill('Orders');
		await editor.getByRole('combobox').first().click();
		await page.getByRole('option', { name: 'Superstores Orders' }).click();
		await editor.getByRole('combobox').nth(1).click(); // column
		await page.getByRole('option', { name: 'Order ID' }).click();
		await editor.getByRole('combobox').nth(2).click(); // aggregation
		await page.getByRole('option', { name: 'Count' }).click();
		await editor.getByRole('button', { name: 'Save KPI' }).click(); // closes the editor

		await expect(page.getByTestId('kpi-value')).toHaveText(/\d/, { timeout: 45_000 });
		await expect(page.getByTestId('tile-title').filter({ hasText: 'Orders' })).toBeVisible();
	});
});

test.describe('themes', () => {
	test('the colour theme can be changed while analysing', async ({ page }) => {
		await openDashboard(page);
		await page.getByRole('button', { name: 'Colour theme' }).click();
		await page.getByRole('menuitem', { name: /Vibrant/ }).click();
		await expect(page.getByTestId('tile-loading')).toHaveCount(0, { timeout: 15_000 });
		expect(await page.evaluate(() => localStorage.getItem('zelij_theme_Overview_of_Orders'))).toBe('vibrant');
		await page.getByRole('button', { name: 'Colour theme' }).click();
		await expect(page.getByRole('menuitem', { name: /Vibrant/ })).toContainText('✓');
	});
});

test.describe('navigation', () => {
	test('data app → dashboard → Build works without errors (client-side navigation)', async ({ page }) => {
		await page.goto('/');
		await page.getByText('Superstores data app').click();
		await expect(page.getByText('Executive summary').first()).toBeVisible({ timeout: 45_000 });
		await page.getByText('Executive summary').first().click();
		await expect(page.getByTestId('kpi-value').first()).toBeVisible({ timeout: 45_000 });

		await page.getByTestId('mode-switch').getByRole('tab', { name: 'Build' }).click();
		await expect(page).toHaveURL(/\/data_app\/Superstores_data_app\/dashboard\/Executive_summary\/edit$/);
		await expect(page.getByRole('button', { name: /Save Dashboard/ })).toBeVisible();
		await expect(page.getByTestId('kpi-value').first()).toBeVisible({ timeout: 45_000 });
		await page.waitForTimeout(1000);
	});

	test('the data app page lists its dashboards', async ({ page }) => {
		await page.goto('/data_app/Superstores_data_app');
		await expect(page.getByText('Executive summary').first()).toBeVisible({ timeout: 45_000 });
		await expect(page.getByText('Overview of Orders').first()).toBeVisible();
		await expect(page.getByText('Segment analysis').first()).toBeVisible();
	});

	test('saving a new dashboard moves to its Build page and enables Analyze', async ({ page }) => {
		await page.goto('/dashboard/new');
		await page.getByRole('button', { name: 'Dashboard settings' }).click();
		await page.locator('#dashboard_label').fill('Saved e2e board');
		await page.keyboard.press('Escape');
		await page.getByRole('button', { name: 'Add Tile' }).click();
		await page.getByRole('tab', { name: 'Text' }).click();
		await page.getByLabel('Text tile content').fill('# Saved');
		await page.getByRole('button', { name: 'Save text' }).click();
		await page.getByRole('button', { name: /Save Dashboard/ }).click();

		await expect(page).toHaveURL(/\/dashboard\/Saved_e2e_board\/edit$/);
		const analyze = page.getByTestId('mode-switch').getByRole('tab', { name: 'Analyze' });
		await expect(analyze).not.toHaveAttribute('aria-disabled', 'true');
		await analyze.click();
		await expect(page).toHaveURL(/\/dashboard\/Saved_e2e_board$/);
		await expect(page.getByTestId('text-tile')).toContainText('Saved');
	});
});
