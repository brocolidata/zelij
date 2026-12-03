---
name: zelij-testing
description: How to run, write and debug tests for the Zelij repo (Vitest unit tests, Playwright e2e, svelte-check). Use when changing Zelij code and needing to verify it, adding or fixing tests, investigating a failing test, or asked to "run the tests" / "test this" in this repository.
---

# Testing Zelij

Three layers. Run the cheapest one that covers your change, then the broader ones before finishing.

| Layer | Command | Time | Run when you changed |
| --- | --- | --- | --- |
| Unit (Vitest) | `npm test` | ~1 s | `src/lib/zelij_utils/**`, `scripts/**`, `parse_config.js` |
| Types | `npm run check` | ~10 s | any `.svelte`/`.ts` |
| E2E (Playwright) | `npm run test:e2e` | ~1–1.5 min | `src/routes/**`, `src/lib/components/**`, CSS, config samples |

Baseline: all unit and e2e tests pass; `npm run check` reports **12 errors, 2 warnings in 4 files** (pre-existing; don't add new ones). Current counts are in `AGENTS.md`.

## Running
```bash
npm test                                        # all unit tests
npx vitest run src/lib/zelij_utils/filters      # by path fragment
npx vitest run -t "toggleFilter"                # by test name
npx playwright test tests/e2e/analysis.spec.js  # one e2e file
npx playwright test -g "clicking a bar"         # one e2e test
npx playwright test --headed                    # watch the browser
npx playwright show-trace test-results/<dir>/trace.zip   # after a failure
```
First time on a machine: `npx playwright install chromium`.

### E2E specifics
- Playwright starts the server itself: `parse-config` → `build` → `vite preview` on **:4173** (reuses one already running there). So e2e always tests the **production build**; dev-only problems (e.g. `effect_update_depth_exceeded`) need a manual dev-mode check (see the `browser-usage` skill).
- Run it **detached** if the tool call might time out, then poll:
  ```bash
  (setsid npm run test:e2e > /tmp/e2e.log 2>&1 &); sleep 110; grep -E " passed| failed|✘" /tmp/e2e.log
  ```
- Free the ports afterwards (don't `pkill -f`):
  `for pid in $(ss -ltnp | grep -E ":(4173|4177|5173)" | grep -o "pid=[0-9]*" | cut -d= -f2); do kill $pid; done`
- Failures leave screenshots/traces in `test-results/` (git-ignored); **look at the screenshot first**.

## Writing tests
- **Unit tests** sit next to the code (`*.test.ts` / `*.test.js`; picked up from `src/**` and `scripts/**`). Put logic in pure modules (no store/DuckDB imports) so they're testable; mock `$lib/...` with `vi.mock` when needed (examples: `store/stores.test.js`, `charts/echarts_format.test.ts`).
- **E2E specs** live in `tests/e2e/`. Import from `./fixtures.js` (not `@playwright/test`): it fails any test on an uncaught page error.
- Prefer `data-testid` / roles / visible text; existing ids: `tile`, `tile-title`, `tile-loading`, `tile-error`, `tile-empty`, `tile-sql`, `kpi-value`, `text-tile`, `add-note`, `note-card`, `notebook`, `mode-switch`, `save-state`, `breadcrumbs`, `brand-hero`.
- Wait for state, not time: `await expect(page.locator('canvas')).toHaveCount(4)` then `tile-loading` count 0 (see `openDashboard` helpers in the specs).
- Chart clicks use relative coordinates in a 1440×900 viewport against the sample data (`clickChart(page, canvasIndex, xRatio, yRatio)`); if you change sample dashboards or chart layout, update those ratios.
- Notes tests reset `localStorage.zelij_notes` via an init script; any test touching persisted state should reset it.
- CSS transitions (e.g. header accent): use `toHaveCSS(...)`, which retries, instead of reading once.
- Cover failure paths too: `page.route('**/data/superstore.parquet', r => r.abort())` then `unroute` + Retry.
- When fixing a bug, add the test that would have caught it (e.g. navigate by clicking links, not only `goto`).

## Debugging checklist
1. Reproduce with the browser skill and print `pageerror`/`console.error`.
2. Unit failure → read the assertion diff; fix the code, not the test, unless the behaviour change is intended (then say so).
3. E2E timeout → open the failure screenshot: an overlay (sheet/dialog) intercepting clicks is a common cause; close it or wait for it.
4. After CSS/markup changes, re-run **all** e2e: layout tests (phone width, wide screens, title position) catch regressions elsewhere.
5. Update `README.md`/`AGENTS.md` counts and commands if they change.
