<script>
    import { onMount, setContext } from "svelte";
    import { writable } from "svelte/store";
    import { base } from "$app/paths";
    import { goto } from "$app/navigation";
    import { dashboardURL, dashboardEditURL } from "$lib/zelij_utils/dashboard_mode.js";
    import { beforeNavigate } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { getDashboardByName } from "$lib/zelij_utils/stores";
    import Grid from "svelte-grid";
    import gridHelp from "svelte-grid/build/helper/index.mjs";
    import Tile from "$custom_ui/dashboard/tile.svelte";
    import DashboardEditBar from "$custom_ui/dashboard/dashboard_edit_bar.svelte";
    import {
        resolveDashboardName,
        createNewTile,
        removeTile,
        updateTile as updateTileHelper,
        toggleEditInTiles,
        dashboardFingerprint
    } from "$lib/zelij_utils/grid_utils.ts";

    let {
        dashboardName=$bindable(),
        dataAppName="",
        onSave
    } = $props()

    const COLS = 6;
    const cols = [[1200, COLS]];
    const id = () => "_" + Math.random().toString(36).substr(2, 9);
    const randomNumberInRange = (min, max) => Math.random() * (max - min) + min;

    let isSaving = $state(false);
    let editMode = $state(true);
    let adjustAfterRemove = false;
    let dashboard = $state({});
    let dashboardLabel = $state("");
    let dashboardDescription = $state("");
    let dashboardTheme = $state("default");

    // tiles read the palette from this context (note functions are Analyze-only, so tiles show no note buttons here)
    const themeStore = writable("default");
    setContext("dashboardCtx", { dashboardName, dataAppName, theme: themeStore, highlight: writable(null) });
    $effect(() => themeStore.set(dashboardTheme));
    // name the dashboard is stored under: the existing one, or (after the first save of a new one) the saved one
    // svelte-ignore state_referenced_locally
    let savedName = $state(dashboardName);
    let savedFingerprint = $state(null);
    let currentFingerprint = $derived(
        dashboardFingerprint({ label: dashboardLabel, description: dashboardDescription, theme: dashboardTheme, tiles: items }, COLS)
    );
    let isDirty = $derived(savedFingerprint !== null && currentFingerprint !== savedFingerprint);
    let dashboardState = $derived({
        name:resolveDashboardName(savedName, dashboardLabel),
        label:dashboardLabel,
        description:dashboardDescription,
        ...(dashboardTheme !== "default" ? { theme: dashboardTheme } : {}),
        tiles:items
    });
    let items = $derived.by(() => {
        if (dashboard?.tiles) {
            return dashboard.tiles.map((tile) => ({
                ...tile,
                [COLS]: gridHelp.item(tile[COLS] || { x: 0, y: 0, w: 2, h: 2 }),
            }));
        } else {
            return [];
        }
    })
    // svelte-ignore state_referenced_locally
    // let { definition_source, ...cleanDashboard } = dashboard || {};
    onMount(() => {
        if (dashboardName) {
            dashboard = getDashboardByName(dashboardName);
            if (dashboard) {
                dashboardLabel = dashboard.label;
                dashboardDescription = dashboard.description;
                dashboardTheme = dashboard.theme ?? "default";
                // let { definition_source, ...cleanDashboard } = dashboard || {};
                let { definition_source, ...cleanDashboard } = dashboard;
                dashboardState = cleanDashboard;
            }
        }
        toggleEdit(); // ensure attributes are set based on editMode
        savedFingerprint = currentFingerprint;
    });

    // warn before leaving with unsaved changes
    beforeNavigate(({ cancel, type }) => {
        if (!isDirty) return;
        if (type === "leave") {
            cancel(); // triggers the browser's own confirmation dialog
        } else if (!confirm("You have unsaved changes. Leave without saving?")) {
            cancel();
        }
    });

    function toggleEdit() {
        items = toggleEditInTiles(items, COLS, editMode);
    }
    
    function addTile() {
        items = [...items, createNewTile(editMode, items)];
    }

    function remove(item) {
        items = removeTile(items, item.id, adjustAfterRemove);
    }

    function saveDashboard() {
        const wasNew = !dashboardName;
        onSave(dashboardState);
        savedName = dashboardState.name;
        savedFingerprint = currentFingerprint;
        // a newly created dashboard now exists: move to its own Build page so the Analyze tab becomes available
        if (wasNew) goto(dashboardEditURL(savedName, dataAppName, base), { replaceState: true });
        toast.success(`"${dashboardLabel}" saved`, {
            description:
                "Saved for this session. Use Manage assets to keep it in this browser, or Export to add it to your YAML config.",
            action: {
                label: "Start analysing →",
                onClick: () => goto(dashboardURL(savedName, dataAppName, base)),
            },
        });
    }

    function updateTile(updated) {
        items = updateTileHelper(items, updated);
    }

</script>

<DashboardEditBar
    bind:editMode
    bind:dashboardLabel
    bind:dashboardDescription
    bind:dashboardTheme
    {dashboardState}
    originalName={savedName}
    {isDirty}
    {addTile}
    {COLS}
    onEditModeToggle={toggleEdit}
    onSave={saveDashboard}
/>

<div class="flex items-center justify-between space-y-2 ps-8 pt-3">
    <h2 class="text-3xl font-bold tracking-tight">{dashboardLabel}</h2>
</div>

<div class="w-full">
    <Grid bind:items rowHeight={100} let:item let:dataItem {cols}>
        <Tile
            remove={() => remove(dataItem)}
            {dataItem}
            {editMode}
            onUpdate={(event) => updateTile(event)}
        />
    </Grid>
</div>
