# AGENTS.md

Guidance for AI coding agents working in this repository. Humans: see `README.md`.

## What this project is
**Zelij** is "BI-as-Code": dashboards are defined in YAML and compiled into a static SvelteKit site.
Queries run in the browser with DuckDB-WASM; charts use ECharts; UI is shadcn-svelte + Tailwind 4.
Svelte 5 (runes: `$state`, `$derived`, `$effect`, `$props`), SvelteKit with `adapter-static`, Node ESM (`"type": "module"`).

## Setup
```bash
npm install                      # Node >= 20 (CI uses 20; .npmrc has engine-strict=true)
npx playwright install chromium  # only needed for e2e tests
npm run parse-config             # generates static/config/*.json and static/data/* (git-ignored output)
```

## Commands
| Task | Command |
| --- | --- |
| Dev server | `npm run dev` (run `npm run parse-config` first) |
| Production build | `npm run parse-config && npm run build` |
| Unit tests | `npm test` |
| One unit test file | `npx vitest run path/to/file.test.ts` or `-t "test name"` |
| E2E tests | `npm run test:e2e` |
| One e2e test | `npx playwright test -g "test name"` |
| Type check | `npm run check` |

## Testing rules (important)
- **Always run `npm test` after changing code in `src/lib/zelij_utils/`, `scripts/` or `parse_config.js`** and add/adjust tests for new logic. It takes ~1 s.
- **Run `npm run test:e2e` after changing anything under `src/routes/` or `src/lib/components/custom_ui/`** (tiles, filters, edit pages, loading). It takes ~1 min and builds the app.
- Expected baseline: all unit tests pass (96); all e2e tests pass (16); `npm run check` reports **12 errors and 2 warnings in 4 files** (pre-existing). Do not add new ones; fixing existing ones is welcome.
- Unit tests live next to the code (`*.test.ts` / `*.test.js`) and are picked up from `src/**` and `scripts/**` (see `vitest.config.js`). E2E tests live in `tests/e2e/` and are NOT picked up by Vitest.
- Keep logic testable: put pure logic in plain `.ts`/`.js` modules with no store/DuckDB imports, and mock `$lib/...` modules with `vi.mock` when needed (see `store/stores.test.js`, `charts/echarts_format.test.ts`).
- E2E specifics:
  - Playwright starts the server itself (`parse-config` + `build` + `vite preview` on port **4173**); it reuses a server already running on that port. Don't start your own on 4173 unless intended; kill background servers you start (don't use `pkill -f` with a pattern that appears in your own command line).
  - Chart-click tests use relative coordinates in a 1440x900 viewport against the sample data. If you change `zelij_config/` samples or chart layout, update `tests/e2e/dashboard.spec.js`.
  - Failures write screenshots/traces to `test-results/` (git-ignored). Use `npx playwright show-trace <trace.zip>`.
  - For ad-hoc screenshots, use Playwright scripts outside the repo (e.g. `/tmp`) and view the PNGs.
- CI (`.github/workflows/deploy_pages.yml`) runs `npm test`, `parse-config`, `build` on push to `main`; e2e and `check` are not in CI.

## Repository map
```
zelij_config/            sample YAML (data_sources, data_apps, dashboards) — user content
zelij_data/              sample parquet files
parse_config.js          CLI: merge YAML -> static/config/zelij_configuration.json, validate, copy data
scripts/config_lib.js    merge + validation logic (tested in scripts/config_lib.test.js)
src/routes/              SvelteKit pages: dashboard/, data_app/, data_sources/, assets_management/
src/lib/zelij_utils/
  charts/                query builder, series inference, ECharts options, SQL filter wrapper (pure, tested)
    labels.ts            readable metric/series names ("Count of Order ID")
    errors.ts            short error messages for tiles
  charts_utils.ts        barrel re-export of ./charts (keep imports working)
  store/                 dashboards / data_apps / data_sources stores + pure collection helpers
  stores.js              barrel re-export of ./store
  breadcrumbs.js         pure breadcrumb trail per route (component: custom_ui/breadcrumbs.svelte)
  filters.js             pure cross-filter helpers (toggle, group, per-tile) + URL encode/decode (?f=)
  source_loader.js       pure lazy/parallel/retryable loader with status callbacks
  data_loading.js        wires the loader to DuckDB + stores: ensureSource(s), retrySource, markSourceReady
  log.js                 debug() — silent unless localStorage.zelij_debug = '1'
  grid_utils.ts          tile/grid helpers, dashboard naming rules
  duckdb.ts              DuckDB-WASM setup, table loading, queries
  localStorage_stores.js stores persisted to localStorage (prefix `zelij_`)
  zelij_config.js        fetches /config/zelij_configuration.json
src/lib/components/custom_ui/   app components (dashboard/tile.svelte, filter bar, edit bars, editors)
src/lib/components/ui/          generated shadcn-svelte components — do not hand-edit
tests/e2e/               Playwright specs
```
Path aliases: `$lib` -> `src/lib`, `$custom_ui` -> `src/lib/components/custom_ui`.

## Brand & styling rules
- Identity (from `zelij_banner.svg`): zellij tile star, blue `#1642A9`, green `#34A851`/`#5EBA45`, black `#070A10`, off-white `#F5F5F5`. Tokens are CSS variables in `src/app.css` (`--brand-*`, plus the shadcn semantic tokens `--primary`, `--accent`, `--muted`… mapped to them, light and dark).
- **Never hard-code colours or `gray-*`/`green-*` utilities** in components: use semantic tokens (`text-foreground`, `text-muted-foreground`, `bg-muted`, `bg-card`, `border-border`, `bg-brand-green`, `text-success`…). Raw hex is only for ECharts palettes (`charts/palettes.ts`) and SVG assets.
- Build mode = blue accent, Analyze mode = green accent (header underline, mode switch). Note pins are amber on purpose (annotations must stand out from the brand palette).
- Brand utilities: `.brand-wordmark` (thin Josefin), `.brand-tagline` (green Crimson serif), `.brand-lattice` (tile pattern), `.brand-glow`; `BrandHero` component for hero areas. The logo for dark backgrounds is `static/zelij_logo.svg` (transparent) / `AppLogo` (uses `var(--background)`).
- Default chart palette is `default` = Zelij brand colours (`darkColors` for dark mode); `classic` = ECharts defaults. Pass the colour mode to `withPalette(options, theme, mode)`.
- Brand tests: `tests/e2e/brand.spec.js` (tokens, hero, header, cards) and `charts/analysis.test.ts` (palettes).

## Config pipeline & data model
- YAML files under `ZELIJ_CONFIG_FOLDER` (default `zelij_config`) are merged; `data_sources`, `dashboards`, `data_apps` arrays are concatenated.
- `parse_config.js` **exits non-zero** on invalid config: duplicate/missing names, missing data file, tile with unknown `dataset`, data app with unknown dashboard. Extend `scripts/config_lib.js` + its tests when adding schema rules.
- Env vars: `ZELIJ_CONFIG_FOLDER`, `ZELIJ_DATA_FOLDER`, `BASE_PATH` (URL base for the build; unset locally).
- Generated and git-ignored: `static/config/*.json`, `static/data/*.parquet`, `build/`, `.svelte-kit/`, `test-results/`.
- At runtime, stores are loaded from the config, then merged with items persisted in localStorage (by `name`; persisted wins).

## Conventions & gotchas
- Dashboard `name` is an identifier (used in URLs and data apps). Existing dashboards keep their name when the label changes; new names derive from the label (`labelToName`).
- `getDatasetColumns` / `get(store)` helpers read stores imperatively and are **not reactive**; don't put them in `$derived` expecting updates.
- Tile lifecycle: `onMount` must return its cleanup synchronously (async work goes in an inner IIFE). Dispose charts, unsubscribe stores, remove DOM listeners. The e2e "no listener leaks" test guards this.
- **Data loading is lazy.** The layout only loads the config and fills the stores (`dataLoaded` means "stores ready", not "data loaded"). Anything that queries a table must first `await ensureSource(name)` / `ensureSources([...])` (tiles, the chart editor and the data source page do). DuckDB tables are created on first use, in parallel, with per-source status in the `sourceStatus` store. Uploaded (`definition_source: 'in-memory'`) files only exist in the session that uploaded them (`markSourceReady`); after a reload they report a clear error.
- `queryRows(sql)` throws (tiles show the error with Retry / Show SQL); `runChartQuery(sql)` swallows errors (editor use).
- Tiles: title/description are HTML in the tile header (`buildOptionsFromUI({ hideTitle: true })`); series names come from `getSeriesLabel` (explicit `label` > metric label > raw column) while `encode` keeps the raw SQL column. Tile states: `empty | loading | ready | nodata | error` (`data-testid="tile-*"`).
- Dashboard filters are mirrored in the URL (`?f=`); a tile re-selects its own filtered bars after each render. The filter bar lives in the title row so it never shifts the layout.
- The edit page tracks unsaved changes with `dashboardFingerprint` and warns before leaving; "saved" means saved for the session (stores) — persisting to localStorage is a separate, explicit action in Manage assets.
- Debug logging goes through `debug()` (`log.js`); don't add bare `console.log`.
- Cross-filters are `{ tileID, datasetName, column, columnType, value, dispatchEvent }`; identity is `tileID + datasetName + column + value` (`filters.js`).
- SQL is built by string concatenation in `charts/query.ts` and `charts/sql_filters.ts`: always escape values (`'` -> `''`) and quote identifiers; use `metricAlias` for aggregation column aliases so queries and series names stay in sync.
- Prefer small, pure, tested modules over growing `tile.svelte` (~330 lines) or other large components.
- Don't edit files in `src/lib/components/ui/` by hand; regenerate with shadcn-svelte if needed.
- Keep barrels (`charts_utils.ts`, `stores.js`) working: existing Svelte imports rely on them.

## Workflow expectations
- Make focused changes; run the relevant tests above before finishing; report what you ran and the results.
- Update `README.md` (human docs) and this file when commands, structure or conventions change.
- Don't commit unless asked.
