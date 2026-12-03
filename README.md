![Zelij banner](/zelij_banner.svg)

**BI-as-Code**: define your dashboards in YAML and generate a static web page.
Queries run in the browser with DuckDB-WASM, charts are rendered with ECharts.

## How it works

1. You describe data sources, dashboards and data apps in YAML (`zelij_config/`).
2. Your data files (parquet) live in `zelij_data/`.
3. `npm run parse-config` merges all YAML files into `static/config/zelij_configuration.json`,
   validates it, and copies the data to `static/data/`.
4. `npm run build` produces a static site in `build/`.

## Quickstart

```bash
npm install
npm run parse-config
npm run dev          # development server
npm run build        # static build in ./build
npm run preview      # preview the build
npm test             # unit tests (Vitest)
npm run test:e2e     # browser tests (Playwright)
```

## Brand identity

Zelij's look comes from the logo (`zelij_banner.svg`): the **zellij tile star**, royal blue with a green heart, on black.

| Token | Value | Used for |
| --- | --- | --- |
| `--brand-blue` | `#1642A9` | primary actions, links, focus, **Build** mode, first chart colour |
| `--brand-green` | `#34A851` (`#5EBA45` light) | "Add" action, **Analyze** mode, success, tagline |
| `--brand-ink` / `--brand-paper` | `#070A10` / `#F5F5F5` | dark mode background / text, the home hero |
| `--brand-blue-bright` | `#4F83F0` | blue on dark backgrounds |

Typography: **Josefin Sans** (thin, geometric) for the wordmark and headings, **Crimson Pro** for the green tagline; body text stays system sans.
Fonts are self-hosted (`@fontsource`), so the static site makes no third-party requests.
The default chart palette ("Zelij") is the brand colours, with brighter variants in dark mode; the previous ECharts colours are available as "Classic".

Tokens live in `src/app.css`; use semantic classes (`bg-primary`, `text-muted-foreground`, `bg-brand-green`…) rather than raw colours.

## How data loads

The app starts as soon as the configuration is loaded. Each data source (parquet file) is downloaded and
registered in DuckDB **the first time a dashboard, tile or page needs it**, in parallel, and failures are shown
on the tile (with *Retry* and *Show SQL*) and on the Data Sources page. Files you upload through **Add → Data Source**
only live for the current session; after a reload upload them again.

Dashboard filters are stored in the URL (`?f=…`), so a filtered view can be shared or reloaded.
On narrow screens the 6-column grid collapses to 4, 2 and 1 columns.

Set `localStorage.zelij_debug = '1'` in the browser console to see query/loading logs.

## Testing

There are two kinds of tests.

| Command | What it runs | Speed | Needs |
| --- | --- | --- | --- |
| `npm test` | Unit tests (Vitest): config validation, SQL/chart builders, stores, filters | ~1 s | `npm install` |
| `npm run test:watch` | Same, re-runs on file changes | n/a | `npm install` |
| `npm run test:e2e` | Browser tests (Playwright + Chromium): loading, filters, layout, editing | ~1 min | Chromium (see below) |
| `npm run check` | Type check (`svelte-check`) | ~10 s | `npm install` |

### Unit tests
Test files sit next to the code they cover (`*.test.ts` / `*.test.js`, under `src/` and `scripts/`).

```bash
npm test                                   # everything
npx vitest run src/lib/zelij_utils/filters # one file or folder (name filter)
npx vitest run -t "toggleFilter"           # tests whose name matches
```

### End-to-end tests
They live in `tests/e2e/`. Playwright starts the app itself: it runs `parse-config`, `build`, then
`vite preview` on port **4173** (so the first run takes a while). If something already listens on 4173 locally, it is reused.

```bash
npx playwright install chromium            # once per machine
npm run test:e2e
npx playwright test -g "clicking a bar"    # a single test by name
npx playwright test --headed               # watch the browser
npx playwright show-trace test-results/<test-folder>/trace.zip   # debug a failure
```

On failure, screenshots and traces are written to `test-results/` (git-ignored).
Tests that click on charts use relative coordinates in a 1440x900 viewport with the sample data in `zelij_config/` and
`zelij_data/`; if you change the sample dashboards, update the positions in `tests/e2e/dashboard.spec.js`.

**Known state:** `npm run check` currently reports 12 pre-existing type errors, so it is not enforced in CI.
CI (`.github/workflows/deploy_pages.yml`) runs `npm test` before building; e2e tests are not run in CI yet.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `ZELIJ_CONFIG_FOLDER` | `./zelij_config` | Folder scanned (recursively) for `.yml`/`.yaml` files |
| `ZELIJ_DATA_FOLDER` | `./zelij_data` | Folder copied to `static/data/` |
| `BASE_PATH` | _(empty)_ | URL base path for the build (e.g. `/repo-name` on GitHub Pages) |

## Configuration reference

YAML files can be split freely; `data_sources`, `dashboards` and `data_apps` lists are concatenated.

### Data sources
```yaml
data_sources:
  - name: superstores_orders     # unique id, referenced by charts
    label: Superstores Orders
    path: superstore.parquet     # relative to the data folder (or a URL)
```

### Data apps
Group dashboards together.
```yaml
data_apps:
  - name: Superstores_data_app
    label: Superstores data app
    description: ...
    dashboards: [Overview_of_Orders, Segment_analysis]   # dashboard names
```

### Dashboards
```yaml
dashboards:
  - name: Segment_analysis
    label: Segment analysis
    description: ...
    tiles:                       # grid layout + chart per tile
      - id: _hq2b7hzt2
        "6": { w: 2, h: 3, x: 0, y: 0 }
        chart:
          type: ui               # ui editor config (see zelij_config/superstores/ for full examples)
          configuration:
            dataset: superstores_orders
            dimensions: { main: Region, secondary: Segment }
            metrics: { main: { column: Sales, aggregation: sum } }
            series: [{ column: Consumer, type: bar }]
```
See `zelij_config/superstores/*.yml` for complete examples.

### Validation
`parse-config` fails (non-zero exit) when it finds duplicate or missing names, a data source
file that doesn't exist, a tile referencing an unknown dataset, or a data app referencing an unknown dashboard.

## Project layout

- `zelij_config/`, `zelij_data/`: your YAML and data (samples included)
- `parse_config.js`, `scripts/config_lib.js`: config merge + validation
- `src/routes/`: pages (dashboards, data apps, data sources, assets management)
- `src/lib/zelij_utils/`: DuckDB, `charts/` (queries, series, ECharts options), `store/` (dashboards, data apps, data sources)
- `src/lib/components/custom_ui/`: app components (`ui/` is generated shadcn-svelte)
- `*.test.ts` / `*.test.js`: Vitest tests next to the code (`npm test`)
- `tests/e2e/`: Playwright browser tests (`npm run test:e2e`)

## Deployment

Pushing to `main` runs `.github/workflows/deploy_pages.yml` (test, parse-config, build, deploy to GitHub Pages).
