<script>
    import { get, writable } from "svelte/store";
    import { onMount, setContext } from "svelte";
    import Grid from "svelte-grid";
    import gridHelp from "svelte-grid/build/helper/index.mjs";
    import Tile from "$custom_ui/dashboard/tile.svelte";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
    import { buttonVariants } from "$lib/components/ui/button/index.js";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Pencil, Ellipsis, NotebookPen, StickyNote, Palette } from "@lucide/svelte";
    import { toggleEditInTiles } from "$lib/zelij_utils/grid_utils.ts";
    import DashboardFilterBar from "$custom_ui/dashboard/dashboard_filter_bar.svelte";
    import NoteComposer from "$custom_ui/analysis/note_composer.svelte";
    import NotesDrawer from "$custom_ui/analysis/notes_drawer.svelte";
    import { getDashboardByName, createFiltersStore, notesStore } from "$lib/zelij_utils/stores";
    import { PALETTES } from "$lib/zelij_utils/charts_utils";
    import { page } from "$app/state";
    import { base } from "$app/paths";
    import { replaceState, goto } from "$app/navigation";
    import { encodeFilters, decodeFilters } from "$lib/zelij_utils/filters.js";
    import { noteViewUrl } from "$lib/zelij_utils/notes.js";

    let { dashboardName, dataAppName = "", editURL } = $props();

    // One filters store per dashboard, initialised from the URL (?f=...) so filtered views can be shared
    let filtersStore = createFiltersStore();
    filtersStore.set(decodeFilters(page.url.searchParams.get("f")));
    setContext("filters", filtersStore);

    const COLS = 6;
    // responsive: svelte-grid derives the layouts of the narrower breakpoints from the 6-column one
    const cols = [[1200, COLS], [900, 4], [600, 2], [0, 1]];
    const editMode = false;
    let tiles = $state({});
    let viewKey = $state(0); // bump to rebuild all tiles (used when restoring a note's view)

    let dashboard = $derived(getDashboardByName(dashboardName));
    let items = $derived.by(() => {
        if (dashboard?.tiles) {
            return dashboard.tiles.map((tile) => ({
                ...tile,
                [COLS]: gridHelp.item(tile[COLS] || { x: 0, y: 0, w: 2, h: 2 }),
            }));
        }
        return [];
    });

    // ---- theme: the dashboard's saved palette, overridable (and remembered) by the analyst -------
    const THEME_KEY = `zelij_theme_${dashboardName}`;
    const storedTheme = typeof localStorage !== "undefined" ? localStorage.getItem(THEME_KEY) : null;
    const theme = writable(storedTheme ?? getDashboardByName(dashboardName)?.theme ?? "default");
    function chooseTheme(value) {
        theme.set(value);
        localStorage.setItem(THEME_KEY, value);
    }

    // ---- notes -------------------------------------------------------------------------------
    let composerOpen = $state(false);
    let draft = $state(null);
    let editingNote = $state(null);
    let notebookOpen = $state(false);
    let focusId = $state(null);
    const highlight = writable(null);
    let noteCount = $derived($notesStore.filter((n) => n.dashboard === dashboardName).length);

    function requestNote(partial = {}) {
        editingNote = null;
        draft = {
            dashboard: dashboardName,
            dataApp: dataAppName,
            filters: encodeFilters(get(filtersStore)),
            ...partial,
        };
        composerOpen = true;
    }

    function focusNote(id) {
        focusId = id;
        notebookOpen = true;
    }

    // the notebook (a drawer) would cover the composer dialog: close it while editing, then bring it back
    let reopenNotebook = false;
    function editExisting(note) {
        draft = null;
        editingNote = note;
        reopenNotebook = true;
        focusId = note.id;
        notebookOpen = false;
        composerOpen = true;
    }
    $effect(() => {
        if (!composerOpen && reopenNotebook) {
            reopenNotebook = false;
            notebookOpen = true;
        }
    });

    function flashTile(tileID) {
        if (!tileID) return;
        highlight.set(tileID);
        setTimeout(() => highlight.set(null), 3000);
    }

    /** Brings the dashboard back to the view a note was taken in. */
    function restoreNote(note) {
        notebookOpen = false;
        const sameDashboard = note.dashboard === dashboardName && (note.dataApp || "") === (dataAppName || "");
        if (!sameDashboard) {
            goto(noteViewUrl(note, base));
            return;
        }
        filtersStore.set(decodeFilters(note.filters));
        viewKey++; // tiles re-render with the restored filters (and re-select their bars)
        setTimeout(() => flashTile(note.tileID), 900);
    }

    setContext("dashboardCtx", { dashboardName, dataAppName, theme, highlight, requestNote, focusNote });

    onMount(() => {
        toggleEdit(); // ensure attributes are set based on editMode
        // arriving from a note link (?note=id): highlight the tile it was taken on
        const noteId = page.url.searchParams.get("note");
        if (noteId) {
            const note = get(notesStore).find((n) => n.id === noteId);
            setTimeout(() => flashTile(note?.tileID), 1500);
        }
    });

    // keep the URL in sync with the active filters (without adding history entries)
    $effect(() => {
        const encoded = encodeFilters($filtersStore);
        if ((page.url.searchParams.get("f") ?? "") === encoded) return;
        const url = new URL(page.url);
        if (encoded) url.searchParams.set("f", encoded);
        else url.searchParams.delete("f");
        try {
            replaceState(url, page.state);
        } catch {
            // router not ready yet: the next filter change will sync the URL
        }
    });

    function toggleEdit() {
        items = toggleEditInTiles(items, COLS, editMode);
    }

    function removeFilterFromTile(filterToRemove) {
        const tile = tiles[filterToRemove.tileID];
        tile?.unselect?.(filterToRemove);
    }
</script>

<div class="flex flex-wrap items-center gap-y-1">
    <h2 class="p-4 text-3xl font-bold tracking-tight">{dashboard.label}</h2>
    <DropdownMenu.Root>
        <DropdownMenu.Trigger class="{buttonVariants({ variant: 'ghost', size: 'icon' })} justify-center" aria-label="Dashboard menu">
            <Ellipsis />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content class="w-56">
            <DropdownMenu.Group>
                <DropdownMenu.Item onSelect={() => goto(editURL)}>
                    <Pencil class="mr-2 size-4" />
                    Edit
                </DropdownMenu.Item>
            </DropdownMenu.Group>
        </DropdownMenu.Content>
    </DropdownMenu.Root>

    <!-- filters live in the title row: showing/hiding them never moves the dashboard -->
    <DashboardFilterBar onRemoveFilter={(filterToRemove) => removeFilterFromTile(filterToRemove)} />

    <div class="ml-auto flex items-center gap-2 pr-4" data-testid="analyze-toolbar">
        <DropdownMenu.Root>
            <DropdownMenu.Trigger class="{buttonVariants({ variant: 'ghost', size: 'icon' })} justify-center" aria-label="Colour theme" title="Colour theme">
                <Palette class="size-4" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Content class="w-48">
                {#each PALETTES as p (p.value)}
                    <DropdownMenu.Item onSelect={() => chooseTheme(p.value)}>
                        <span class="mr-2 flex gap-0.5">
                            {#each (p.colors ?? ["#5470c6", "#91cc75", "#fac858"]).slice(0, 4) as c (c)}
                                <span class="size-3 rounded-full" style="background:{c}"></span>
                            {/each}
                        </span>
                        {p.label}{$theme === p.value ? " ✓" : ""}
                    </DropdownMenu.Item>
                {/each}
            </DropdownMenu.Content>
        </DropdownMenu.Root>
        <Button variant="outline" size="sm" class="gap-1.5" onclick={() => requestNote()} data-testid="add-dashboard-note">
            <StickyNote class="size-4" /> Add note
        </Button>
        <Button variant="outline" size="sm" class="gap-1.5" onclick={() => { focusId = null; notebookOpen = true; }} data-testid="open-notebook">
            <NotebookPen class="size-4" /> Notebook
            {#if noteCount}
                <span class="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] font-semibold" data-testid="note-count">{noteCount}</span>
            {/if}
        </Button>
    </div>
</div>

<div class="analyze-canvas w-full pb-8">
    {#key viewKey}
        <Grid bind:items rowHeight={100} let:item let:dataItem {cols}>
            <Tile bind:this={tiles[dataItem.id]} {dataItem} {editMode} />
        </Grid>
    {/key}
</div>

<NoteComposer bind:open={composerOpen} {draft} editing={editingNote} />
<NotesDrawer bind:open={notebookOpen} {dashboardName} {focusId} onRestore={restoreNote} onEdit={editExisting} />

<style>
    .analyze-canvas {
        background: radial-gradient(1200px 400px at 20% -10%, color-mix(in srgb, var(--primary) 6%, transparent), transparent);
    }
</style>
