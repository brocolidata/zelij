import { test as base, expect } from '@playwright/test';

/** Same as Playwright's `test`, but every test fails if the page throws an uncaught error (e.g. a reactive loop). */
export const test = base.extend({
	page: async ({ page }, use) => {
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
		await use(page);
		expect(errors, 'uncaught page errors').toEqual([]);
	}
});

export { expect };
