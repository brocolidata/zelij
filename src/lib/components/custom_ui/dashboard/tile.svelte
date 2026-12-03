<script>
    import { get } from "svelte/store";
    import { getContext, onMount } from "svelte";
    import * as echarts from "echarts";
    import { resize } from "@svelte-put/resize";
    import { mode } from "mode-watcher";
    import { tweened } from "svelte/motion";
    import { cubicOut } from "svelte/easing";
    import { Code, Maximize2, Minimize2, RefreshCw, TriangleAlert, ChartColumn, StickyNote, TrendingUp, TrendingDown } from "@lucide/svelte";
    import TileEditBar from "$custom_ui/dashboard/tile_edit_bar.svelte";
    import {
        buildChartQuery,
        buildOptionsFromUI,
        extractDatasetFromChartConfiguration,
        extractTableNames,
        addWhereStatement,
        toolboxIconStyle,
        queryRows,
        formatError,
        formatNumber,
        formatCompact,
        withPalette,
        paletteColors,
        buildNoteMarkers,
        markPointOptions,
        buildKpiQueries,
        computeDelta,
        sparklinePath
    } from "$lib/zelij_utils/charts_utils";
    import { renderMarkdown } from "$lib/zelij_utils/markdown.js";
    import { toggleFilter, filtersForTile, isSameFilter } from "$lib/zelij_utils/filters.js";
    import { getDatasetColumns, notesStore } from "$lib/zelij_utils/stores";
    import { ensureSources } from "$lib/zelij_utils/data_loading";

    let { remove, dataItem = $bindable(), editMode, onUpdate } = $props();

    let chart = $state();
    let chartContainer = $state();
    let chartConfiguration = $state(dataItem?.chart || {});
    let datasetName = $state(null);
    let filtersStore = getContext("filters");
    // dashboard-level context: name, theme store, note requests (Analyze mode only provides the note functions)
    let dashCtx = getContext("dashboardCtx");

    // KPI tile state
    let kpi = $state(null); // { value, trend: number[], delta }
    const kpiValue = tweened(0, { duration: 800, easing: cubicOut });
    let highlighted = $state(false);
    let themeName = $state("default");
    // accent colour of KPI sparklines follows the dashboard palette
    let accent = $derived(paletteColors(themeName, $mode)?.[0] ?? "#5470c6");
    let tileNotes = $state([]);

    // Tile status: 'empty' (not configured) | 'loading' | 'ready' | 'nodata' | 'error'
    let status = $state("loading");
    let errorMessage = $state("");
    let currentSql = $state("");
    let showSql = $state(false);

    let rows = [];
    let disposed = false;
    let renderSeq = 0; // guards against out-of-order async renders
    let lastActiveKey = "";

    // Fullscreen
    let isFullscreen = $state(false);
    let fullscreenContainer = $state();

    const FULLSCREEN_EVENTS = [
        "fullscreenchange",
        "webkitfullscreenchange",
        "mozfullscreenchange",
        "MSFullscreenChange",
    ];

    let tileType = $derived(chartConfiguration?.type);
    let isStatic = $derived(tileType === "kpi" || tileType === "text");

    // Title / description shown in the tile header (HTML) instead of inside the canvas
    let headerTitle = $derived.by(() => {
        if (chartConfiguration?.type === "ui") return chartConfiguration.configuration?.properties?.label ?? "";
        if (chartConfiguration?.type === "kpi") return chartConfiguration.configuration?.label ?? "";
        return chartConfiguration?.configuration?.chartOptions?.title?.text ?? "";
    });
    let headerDescription = $derived.by(() => {
        if (chartConfiguration?.type === "kpi") return "";
        if (chartConfiguration?.type === "ui") return chartConfiguration.configuration?.properties?.description ?? "";
        return chartConfiguration?.configuration?.chartOptions?.title?.subtext ?? "";
    });

    onMount(() => {
        const cleanups = [];

        // KPI / text tiles draw HTML, not a chart (render() creates the chart if the tile becomes a chart tile)
        if (!isStatic) {
            initChart();
            setupEventListeners();
        }
        cleanups.push(() => {
            if (chart && !chart.isDisposed()) chart.dispose();
        });

        FULLSCREEN_EVENTS.forEach((evt) => document.addEventListener(evt, handleFullscreenChange));
        cleanups.push(() =>
            FULLSCREEN_EVENTS.forEach((evt) => document.removeEventListener(evt, handleFullscreenChange)),
        );

        // Subscribes and skips the synchronous initial callback
        const subscribeSkippingFirst = (store, handler) => {
            let first = true;
            const unsubscribe = store.subscribe((value) => {
                if (first) {
                    first = false;
                    return;
                }
                if (!disposed) handler(value);
            });
            cleanups.push(unsubscribe);
        };

        // first render, taking filters that are already set (e.g. restored from the URL) into account
        const initial = activeFilters();
        lastActiveKey = filtersKey(initial);
        render(initial);

        if (filtersStore) subscribeSkippingFirst(filtersStore, applyActiveFilters);
        subscribeSkippingFirst(mode, (theme) => {
            applyTheme(theme);
            render(); // palette colours differ between light and dark
        });
        if (dashCtx?.theme) {
            cleanups.push(dashCtx.theme.subscribe((v) => (themeName = v)));
            subscribeSkippingFirst(dashCtx.theme, () => render());
        }

        // notes pinned on this tile's chart
        cleanups.push(
            notesStore.subscribe((all) => {
                tileNotes = all.filter((n) => n.dashboard === dashCtx?.dashboardName && n.tileID === dataItem?.id);
                updateMarkers();
            }),
        );
        // pulse + scroll when a note's view is restored
        if (dashCtx?.highlight) {
            cleanups.push(
                dashCtx.highlight.subscribe((id) => {
                    highlighted = !!id && id === dataItem?.id;
                    if (highlighted) fullscreenContainer?.scrollIntoView?.({ behavior: "smooth", block: "center" });
                }),
            );
        }

        return () => {
            disposed = true;
            cleanups.forEach((fn) => fn());
        };
    });

    // ---- filters -------------------------------------------------------------------------------

    function activeFilters() {
        if (!filtersStore) return [];
        return filtersForTile(get(filtersStore), datasetName ?? extractDatasetFromChartConfiguration(chartConfiguration), dataItem?.id);
    }

    const filtersKey = (list) => JSON.stringify(list.map((f) => [f.tileID, f.column, f.value]));

    function applyActiveFilters() {
        const active = activeFilters();
        const key = filtersKey(active);
        if (key === lastActiveKey) return; // e.g. this tile's own click: nothing to re-query
        lastActiveKey = key;
        render(active);
    }

    function getColumnTypeByName(columnName) {
        const columns = getDatasetColumns(datasetName) ?? [];
        return columns.find((col) => col.value === columnName)?.type;
    }

    function setupEventListeners() {
        chart.off("click");
        chart.off("contextmenu");
        // right-click a data point to add a note about it
        chart.on("contextmenu", (params) => {
            if (!dashCtx?.requestNote || params.componentType === "markPoint") return;
            params.event?.event?.preventDefault?.();
            startNote(pointFromParams(params));
        });
        chart.on("click", (params) => {
            if (params.componentType === "markPoint") {
                dashCtx?.focusNote?.(params.data?.noteId);
                return;
            }
            // UI charts always filter on the main dimension; advanced charts: first dimension that isn't the series
            const filterDimension =
                chartConfiguration?.type === "ui"
                    ? chartConfiguration.configuration?.dimensions?.main
                    : (params.dimensionNames ?? []).filter((name) => name !== params.seriesName)[0];
            if (!filterDimension) return;

            const filter = {
                tileID: dataItem?.id,
                datasetName,
                column: filterDimension,
                columnType: getColumnTypeByName(filterDimension),
                value: params.value[filterDimension],
                dispatchEvent: { seriesIndex: params.seriesIndex, dataIndex: params.dataIndex },
            };

            // ECharts already toggles the visual selection on click; keep the filter in sync (click again = remove)
            filtersStore?.update((current) => toggleFilter(current, filter));
        });
    }

    /** The data point under an ECharts event, as stored in a note. */
    function pointFromParams(params) {
        if (chartConfiguration?.type !== "ui" || !params?.value) return null;
        const config = chartConfiguration.configuration;
        const column = config?.dimensions?.main;
        if (!column) return null;
        return {
            column,
            value: params.value[column],
            seriesIndex: params.seriesIndex ?? 0,
            seriesName: params.seriesName,
            metricValue: params.value[config.series?.[params.seriesIndex ?? 0]?.column],
        };
    }

    /** Small JPEG of the chart, stored with a note. */
    function captureImage() {
        if (!chart || chart.isDisposed() || isStatic || status !== "ready") return "";
        try {
            return chart.getDataURL({
                type: "jpeg",
                pixelRatio: Math.min(1, 560 / Math.max(chart.getWidth(), 1)),
                backgroundColor: $mode === "dark" ? "#1f2937" : "#ffffff",
                excludeComponents: ["toolbox", "dataZoom"],
            });
        } catch {
            return "";
        }
    }

    function startNote(point = null) {
        dashCtx?.requestNote?.({ tileID: dataItem?.id, tileTitle: headerTitle, point, image: captureImage() });
    }

    // ---- note pins -----------------------------------------------------------------------------

    function markersForRows() {
        if (chartConfiguration?.type !== "ui") return null;
        const config = chartConfiguration.configuration;
        const seriesColumns = (config?.series ?? []).map((s) => s.column);
        if (!config?.dimensions?.main || !seriesColumns.length) return null;
        return buildNoteMarkers(
            tileNotes.filter((n) => n.point),
            rows,
            { dimension: config.dimensions.main, seriesColumns, dimensionOnY: !!config.dimension_on_Y_axis },
        );
    }

    function updateMarkers() {
        if (!chart || chart.isDisposed() || status !== "ready") return;
        const markers = markersForRows();
        if (!markers) return;
        chart.setOption({ series: markers.map((data) => ({ markPoint: markPointOptions(data) })) });
    }

    function findDataIndex(filter) {
        return rows.findIndex(
            (r) => r[filter.column] === filter.value || String(r[filter.column]) === String(filter.value),
        );
    }

    /** Re-applies the visual selection of this tile's own filters (after a re-render or a URL restore). */
    function reselectOwnFilters() {
        if (!filtersStore || !chart || chart.isDisposed()) return;
        for (const filter of get(filtersStore)) {
            if (filter.tileID !== dataItem?.id) continue;
            const dataIndex = findDataIndex(filter);
            if (dataIndex >= 0) {
                chart.dispatchAction({ type: "select", seriesIndex: filter.dispatchEvent?.seriesIndex ?? 0, dataIndex });
            }
        }
    }

    export function unselect(filter) {
        const dataIndex = findDataIndex(filter);
        chart?.dispatchAction({
            type: "unselect",
            seriesIndex: filter.dispatchEvent?.seriesIndex ?? 0,
            dataIndex: dataIndex >= 0 ? dataIndex : filter.dispatchEvent?.dataIndex,
        });
    }

    // ---- chart ---------------------------------------------------------------------------------

    function initChart() {
        chart = echarts.init(chartContainer, $mode === "dark" ? "dark" : undefined);
    }

    function applyTheme(theme) {
        if (!chart || chart.isDisposed()) return;
        chart.setTheme(theme === "dark" ? "dark" : "default");
        chart.setOption({
            toolbox: {
                ...toolboxIconStyle(theme),
                feature: { dataView: { backgroundColor: theme === "dark" ? "#1f2937" : "#ffffff" } },
            },
        });
    }

    function resizeChart() {
        if (chart && !chart.isDisposed()) chart.resize();
    }

    // Returns a copy of the options with the fullscreen toolbox button wired to this tile (never mutates the config)
    function withFullscreenHandler(options) {
        if (!options?.toolbox?.feature?.myFullscreen) return options;
        return {
            ...options,
            toolbox: {
                ...options.toolbox,
                feature: {
                    ...options.toolbox.feature,
                    myFullscreen: { ...options.toolbox.feature.myFullscreen, onclick: () => toggleFullscreen() },
                },
            },
        };
    }

    /** Builds the SQL and ECharts options for the current configuration. */
    function buildRender(filters) {
        const columns = getDatasetColumns(datasetName) ?? [];
        if (chartConfiguration.type === "advanced") {
            const { sqlQuery, chartOptions } = chartConfiguration.configuration;
            const sql = filters.length > 0 ? addWhereStatement(sqlQuery, columns, filters) : sqlQuery;
            // the title is displayed in the tile header
            const { title, ...options } = chartOptions ?? {};
            return { sql, options: chartOptions?.title?.text ? options : chartOptions };
        }
        const config = chartConfiguration.configuration;
        return {
            sql: buildChartQuery(config, columns, filters),
            options: buildOptionsFromUI({ ...config, theme: $mode, hideTitle: true }),
        };
    }

    async function renderKpi(filters) {
        const config = chartConfiguration.configuration;
        const queries = buildKpiQueries(config, getDatasetColumns(datasetName) ?? [], filters);
        if (!queries) {
            status = "empty";
            return;
        }
        currentSql = queries.valueSql;
        const seq = renderSeq;
        const [{ rows: valueRows }, trendResult] = await Promise.all([
            queryRows(queries.valueSql),
            queries.trendSql ? queryRows(queries.trendSql) : Promise.resolve({ rows: [] }),
        ]);
        if (seq !== renderSeq || disposed) return;
        const trend = trendResult.rows.map((r) => Number(r.value));
        const value = Number(valueRows[0]?.value);
        kpi = { value, trend, delta: computeDelta(trend) };
        kpiValue.set(Number.isFinite(value) ? value : 0);
        status = Number.isFinite(value) ? "ready" : "nodata";
    }

    async function render(filters = activeFilters()) {
        if (!chartConfiguration?.type) {
            status = "empty";
            return;
        }
        if (chartConfiguration.type === "text") {
            ++renderSeq;
            status = chartConfiguration.configuration?.content?.trim() ? "ready" : "empty";
            return;
        }
        if (!chart && !isStatic) {
            initChart();
            setupEventListeners();
        }
        const seq = ++renderSeq;
        status = "loading";
        errorMessage = "";
        try {
            datasetName = extractDatasetFromChartConfiguration(chartConfiguration);
            const configuredSql =
                chartConfiguration.type === "advanced" ? chartConfiguration.configuration?.sqlQuery : "";
            // load every data source this tile needs, in parallel, only when first needed
            await ensureSources([...new Set([datasetName, ...extractTableNames(configuredSql)].filter(Boolean))]);

            if (chartConfiguration.type === "kpi") {
                await renderKpi(filters);
                return;
            }

            const { sql, options: baseOptions } = buildRender(filters);
            const options = withPalette(baseOptions, dashCtx?.theme ? get(dashCtx.theme) : undefined, $mode);
            currentSql = sql;
            const result = await queryRows(sql);
            if (seq !== renderSeq || disposed) return;

            rows = result.rows;
            chart.setOption(withFullscreenHandler({ ...options, dataset: { source: rows } }), { notMerge: true });
            reselectOwnFilters();
            status = rows.length ? "ready" : "nodata";
            updateMarkers();
        } catch (e) {
            if (seq !== renderSeq || disposed) return;
            console.error("Tile failed to render:", e);
            rows = [];
            errorMessage = formatError(e);
            status = "error";
        }
    }

    async function saveTile() {
        lastActiveKey = filtersKey(activeFilters());
        await render();
        const { temp, ...chartConfigurationCleaned } = chartConfiguration;
        onUpdate({ id: dataItem.id, chartConfiguration: chartConfigurationCleaned });
    }

    // ---- fullscreen ----------------------------------------------------------------------------

    async function toggleFullscreen() {
        try {
            if (!isFullscreen) {
                const el = fullscreenContainer;
                await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.() ?? el.mozRequestFullScreen?.() ?? el.msRequestFullscreen?.());
            } else {
                await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.() ?? document.mozCancelFullScreen?.() ?? document.msExitFullscreen?.());
            }
        } catch (error) {
            console.error("Fullscreen error:", error);
        }
    }

    function handleFullscreenChange() {
        isFullscreen = !!(
            document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.mozFullScreenElement ||
            document.msFullscreenElement
        );
        setTimeout(resizeChart, 100);
    }
</script>

<div
    bind:this={fullscreenContainer}
    class="tile-card h-full w-full flex flex-col bg-card relative"
    class:fullscreen-active={isFullscreen}
    class:tile-highlight={highlighted}
    class:tile-text={tileType === "text"}
    data-testid="tile"
>
    {#if editMode}
        <TileEditBar
            remove={() => remove(dataItem)}
            bind:chartConfiguration
            onSave={saveTile}
            autoOpen={!chartConfiguration?.type}
        />
    {/if}

    {#if chartConfiguration?.type && tileType !== "text"}
        <div class="flex items-start justify-between gap-2 px-3 pt-2">
            <div class="min-w-0">
                <h3 class="truncate text-sm font-semibold" data-testid="tile-title" title={headerTitle}>{headerTitle}</h3>
                {#if headerDescription}
                    <p class="text-muted-foreground truncate text-xs" title={headerDescription}>{headerDescription}</p>
                {/if}
            </div>
            <div class="flex shrink-0 items-center gap-1">
                {#if dashCtx?.requestNote && !editMode && status !== "loading" && status !== "error"}
                    <button
                        class="tile-btn"
                        aria-label="Add note"
                        title={isStatic ? "Add note" : "Add note (or right-click a data point)"}
                        data-testid="add-note"
                        onpointerdown={(e) => e.stopPropagation()}
                        onclick={() => startNote()}
                    >
                        <StickyNote class="size-4" />
                        {#if tileNotes.length}<span class="text-[10px] font-semibold leading-none">{tileNotes.length}</span>{/if}
                    </button>
                {/if}
                {#if currentSql}
                    <button
                        class="tile-btn"
                        aria-label="Show SQL"
                        aria-pressed={showSql}
                        title="Show SQL"
                        onpointerdown={(e) => e.stopPropagation()}
                        onclick={() => (showSql = !showSql)}
                    >
                        <Code class="size-4" />
                    </button>
                {/if}
                <button
                    class="tile-btn"
                    aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    onpointerdown={(e) => e.stopPropagation()}
                    onclick={toggleFullscreen}
                >
                    {#if isFullscreen}<Minimize2 class="size-4" />{:else}<Maximize2 class="size-4" />{/if}
                </button>
            </div>
        </div>
    {/if}

    <div class="relative min-h-0 grow">
        <div
            bind:this={chartContainer}
            class="chart-container absolute inset-0"
            class:invisible={isStatic}
            class:fullscreen-chart={isFullscreen}
            use:resize
            onresized={resizeChart}
        ></div>

        {#if tileType === "kpi" && kpi && status === "ready"}
            {@const cfg = chartConfiguration.configuration}
            <div class="absolute inset-0 flex flex-col justify-center gap-1 px-5 pb-3" data-testid="kpi">
                <div class="flex items-baseline gap-3">
                    <span
                        class="kpi-value text-4xl font-bold tracking-tight tabular-nums"
                        data-testid="kpi-value"
                        title={String(kpi.value)}
                    >
                        {cfg?.number_format?.type ? formatNumber($kpiValue, cfg.number_format) : formatCompact($kpiValue)}
                    </span>
                    {#if kpi.delta}
                        <span
                            class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold {kpi.delta.direction === 'up'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : kpi.delta.direction === 'down'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                  : 'bg-muted text-muted-foreground'}"
                            data-testid="kpi-delta"
                            title="Change vs previous point of the trend"
                        >
                            {#if kpi.delta.direction === "up"}<TrendingUp class="size-3" />{:else if kpi.delta.direction === "down"}<TrendingDown class="size-3" />{/if}
                            {kpi.delta.pct === null ? formatCompact(kpi.delta.abs) : `${kpi.delta.pct > 0 ? "+" : ""}${kpi.delta.pct.toFixed(1)}%`}
                        </span>
                    {/if}
                </div>
                {#if kpi.trend.length > 1}
                    {@const path = sparklinePath(kpi.trend, 120, 36)}
                    <svg viewBox="0 0 120 36" preserveAspectRatio="none" class="kpi-spark mt-1 h-10 w-full" style="color: {accent}" aria-hidden="true">
                        <defs>
                            <linearGradient id="spark-{dataItem?.id}" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="currentColor" stop-opacity="0.3" />
                                <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
                            </linearGradient>
                        </defs>
                        <path d="{path} L118,36 L2,36 Z" fill="url(#spark-{dataItem?.id})" />
                        <path d={path} fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                {/if}
            </div>
        {:else if tileType === "text" && status === "ready"}
            <div class="prose-note absolute inset-0 overflow-auto p-4 text-sm" data-testid="text-tile">
                {@html renderMarkdown(chartConfiguration.configuration?.content)}
            </div>
        {/if}

        {#if status === "loading"}
            <div class="bg-card absolute inset-0 space-y-3 p-4" data-testid="tile-loading" aria-busy="true" aria-label="Loading chart">
                <div class="bg-muted-foreground/15 h-4 w-1/3 animate-pulse rounded"></div>
                <div class="bg-muted-foreground/15 h-[calc(100%-2rem)] w-full animate-pulse rounded"></div>
            </div>
        {:else if status === "empty"}
            <div class="bg-card brand-lattice text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm" data-testid="tile-empty">
                <ChartColumn class="size-8 opacity-50" />
                <p>{tileType === "text" ? "This text tile is empty." : "This tile isn't configured yet."}</p>
                {#if editMode}<p class="text-xs">Use “Edit” to choose a dataset and metrics.</p>{/if}
            </div>
        {:else if status === "nodata"}
            <div class="bg-card text-muted-foreground absolute inset-0 flex items-center justify-center text-sm" data-testid="tile-nodata">
                No data for the current filters
            </div>
        {:else if status === "error"}
            <div class="bg-card absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center" data-testid="tile-error" role="alert">
                <TriangleAlert class="text-destructive size-6" />
                <p class="text-destructive max-w-full text-sm break-words">{errorMessage}</p>
                <div class="flex gap-2">
                    <button class="tile-btn tile-btn-text" onclick={() => render()}>
                        <RefreshCw class="size-3.5" /> Retry
                    </button>
                    {#if currentSql}
                        <button class="tile-btn tile-btn-text" onclick={() => (showSql = !showSql)}>
                            <Code class="size-3.5" /> {showSql ? "Hide" : "Show"} SQL
                        </button>
                    {/if}
                </div>
            </div>
        {/if}

        {#if showSql && currentSql}
            <pre
                class="bg-popover text-popover-foreground absolute inset-x-0 bottom-0 z-10 max-h-[60%] overflow-auto border-t p-3 font-mono text-xs whitespace-pre-wrap"
                data-testid="tile-sql">{currentSql}</pre>
        {/if}
    </div>
</div>

<style>
    .tile-card {
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
        overflow: hidden;
        transition: box-shadow 0.2s ease, transform 0.2s ease;
    }
    .tile-card:hover {
        box-shadow: 0 6px 18px rgb(0 0 0 / 0.08);
    }
    .tile-text {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
    }
    .tile-highlight {
        animation: tile-pulse 1.2s ease-out 2;
    }
    @keyframes tile-pulse {
        0% { box-shadow: 0 0 0 0 rgb(52 168 81 / 0.7); }
        100% { box-shadow: 0 0 0 14px rgb(52 168 81 / 0); }
    }
    .kpi-spark {
        color: var(--primary);
    }
    .prose-note :global(h3),
    .prose-note :global(h4),
    .prose-note :global(h5) {
        font-weight: 700;
        margin: 0.25rem 0;
    }
    .prose-note :global(h3) { font-size: 1.25rem; }
    .prose-note :global(h4) { font-size: 1.1rem; }
    .prose-note :global(p) { margin: 0.35rem 0; }
    .prose-note :global(ul) { list-style: disc; padding-left: 1.25rem; }
    .prose-note :global(ol) { list-style: decimal; padding-left: 1.25rem; }
    .prose-note :global(blockquote) { border-left: 3px solid var(--border); padding-left: 0.75rem; color: var(--muted-foreground); }
    .prose-note :global(code) { background: var(--muted); border-radius: 0.25rem; padding: 0 0.25rem; }
    .prose-note :global(a) { text-decoration: underline; color: var(--primary); }

    .tile-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        border-radius: 0.375rem;
        padding: 0.25rem;
        color: var(--muted-foreground);
        cursor: pointer;
    }
    .tile-btn:hover,
    .tile-btn[aria-pressed="true"] {
        background: var(--accent);
        color: var(--accent-foreground);
    }
    .tile-btn-text {
        border: 1px solid var(--border);
        padding: 0.25rem 0.625rem;
        font-size: 0.75rem;
    }

    .fullscreen-active {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        z-index: 9999 !important;
        background: var(--background) !important;
        overflow: hidden;
    }

    .fullscreen-chart {
        padding: 1rem;
    }
</style>
