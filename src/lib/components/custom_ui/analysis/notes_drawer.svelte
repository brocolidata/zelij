<script>
    import { base } from "$app/paths";
    import * as Sheet from "$lib/components/ui/sheet/index.js";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import { toast } from "svelte-sonner";
    import { Download, Upload, Pencil, Trash2, Check, RotateCcw, Eye } from "@lucide/svelte";
    import { notesStore, removeNote, editNote, importNotes, exportNotesJSON, exportNotesMarkdown } from "$lib/zelij_utils/stores";
    import { NOTE_KINDS, getKind, filterNotes, sortNotes, describeContext } from "$lib/zelij_utils/notes.js";
    import { renderMarkdown } from "$lib/zelij_utils/markdown.js";
    import { downloadText, dateStamp } from "$lib/zelij_utils/download.js";

    let { open = $bindable(false), dashboardName, focusId = null, onRestore, onEdit } = $props();

    let scope = $state("dashboard"); // 'dashboard' | 'all'
    let kind = $state("");
    let showResolved = $state(true);
    let query = $state("");
    let confirmDeleteId = $state(null);
    let fileInput = $state();

    let visible = $derived(
        sortNotes(
            filterNotes($notesStore, {
                dashboard: scope === "dashboard" ? dashboardName : undefined,
                kind: kind || undefined,
                status: showResolved ? undefined : "open",
                query,
            }),
        ),
    );

    $effect(() => {
        if (open && focusId) {
            setTimeout(() => document.getElementById(`note-${focusId}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
        }
    });

    const when = (ts) => new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

    function exportAs(type) {
        const notes = scope === "dashboard" ? $notesStore.filter((n) => n.dashboard === dashboardName) : $notesStore;
        const name = scope === "dashboard" ? dashboardName : "all";
        if (type === "json") {
            downloadText(`zelij-notes-${name}-${dateStamp()}.json`, exportNotesJSON(notes), "application/json");
        } else {
            downloadText(
                `zelij-notes-${name}-${dateStamp()}.md`,
                exportNotesMarkdown(notes, { base, origin: location.origin, title: scope === "dashboard" ? `Analysis notes: ${dashboardName}` : "Analysis notes" }),
                "text/markdown",
            );
        }
    }

    async function onImport(e) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        const { added, updated, errors } = importNotes(await file.text());
        if (errors.length && !added && !updated) toast.error("Import failed", { description: errors[0] });
        else toast.success(`Imported ${added} new, ${updated} updated note(s)`, { description: errors.length ? `${errors.length} skipped` : undefined });
    }

    function remove(id) {
        if (confirmDeleteId !== id) {
            confirmDeleteId = id;
            setTimeout(() => confirmDeleteId === id && (confirmDeleteId = null), 4000);
            return;
        }
        confirmDeleteId = null;
        removeNote(id);
    }
</script>

<Sheet.Root bind:open>
    <Sheet.Content class="flex h-full w-full flex-col gap-0 sm:max-w-md" data-testid="notebook">
        <Sheet.Header class="pb-2">
            <Sheet.Title>Notebook</Sheet.Title>
            <Sheet.Description>Your analysis notes. Stored in this browser; export to keep or share them.</Sheet.Description>
        </Sheet.Header>

        <div class="space-y-2 px-4 pb-3">
            <Input bind:value={query} placeholder="Search notes and tags…" aria-label="Search notes" />
            <div class="flex flex-wrap items-center gap-1.5">
                <button class="chip" class:chip-active={kind === ""} onclick={() => (kind = "")}>All</button>
                {#each NOTE_KINDS as k (k.value)}
                    <button class="chip" class:chip-active={kind === k.value} style="--kind: {k.color}" onclick={() => (kind = kind === k.value ? "" : k.value)}>
                        {k.icon} {k.label}
                    </button>
                {/each}
            </div>
            <div class="text-muted-foreground flex items-center justify-between text-xs">
                <div class="flex gap-3">
                    <label class="flex items-center gap-1"><input type="radio" bind:group={scope} value="dashboard" /> This dashboard</label>
                    <label class="flex items-center gap-1"><input type="radio" bind:group={scope} value="all" /> All</label>
                </div>
                <label class="flex items-center gap-1"><input type="checkbox" bind:checked={showResolved} /> Show resolved</label>
            </div>
        </div>

        <div class="flex-1 space-y-3 overflow-y-auto px-4 pb-4" data-testid="notes-list">
            {#each visible as note (note.id)}
                {@const k = getKind(note.kind)}
                <article
                    id="note-{note.id}"
                    class="note-card"
                    class:note-focus={note.id === focusId}
                    class:note-resolved={note.status === "resolved"}
                    style="--kind: {k.color}"
                    data-testid="note-card"
                >
                    <header class="flex items-center justify-between gap-2 text-xs">
                        <span class="font-semibold" style="color: {k.color}">{k.icon} {k.label}{note.status === "resolved" ? " · resolved" : ""}</span>
                        <span class="text-muted-foreground">{when(note.createdAt)}</span>
                    </header>
                    {#if note.tileTitle || scope === "all"}
                        <p class="text-muted-foreground mt-0.5 text-xs">{scope === "all" ? note.dashboard : ""}{scope === "all" && note.tileTitle ? " › " : ""}{note.tileTitle}</p>
                    {/if}
                    <div class="note-body mt-1.5 text-sm">{@html renderMarkdown(note.text)}</div>
                    {#if note.image}
                        <img src={note.image} alt="Chart when the note was taken" class="mt-2 max-h-32 w-full rounded border object-cover object-top" loading="lazy" />
                    {/if}
                    {#if describeContext(note).length}
                        <div class="mt-2 flex flex-wrap gap-1 text-[11px]">
                            {#each describeContext(note) as c (c)}<span class="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5">{c}</span>{/each}
                        </div>
                    {/if}
                    {#if note.tags.length}
                        <div class="mt-1.5 flex flex-wrap gap-1 text-[11px]">
                            {#each note.tags as t (t)}<button class="text-primary hover:underline" onclick={() => (query = t)}>#{t}</button>{/each}
                        </div>
                    {/if}
                    <footer class="mt-2 flex items-center gap-1">
                        <Button size="sm" variant="outline" class="h-7 gap-1 px-2 text-xs" onclick={() => onRestore?.(note)} data-testid="note-restore">
                            <Eye class="size-3.5" /> Open view
                        </Button>
                        <Button size="icon" variant="ghost" class="size-7" title={note.status === "open" ? "Mark resolved" : "Reopen"} aria-label={note.status === "open" ? "Mark resolved" : "Reopen"} onclick={() => editNote(note.id, { status: note.status === "open" ? "resolved" : "open" })}>
                            {#if note.status === "open"}<Check class="size-3.5" />{:else}<RotateCcw class="size-3.5" />{/if}
                        </Button>
                        <Button size="icon" variant="ghost" class="size-7" title="Edit" aria-label="Edit note" onclick={() => onEdit?.(note)}><Pencil class="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" class="ml-auto h-7 px-2 text-xs {confirmDeleteId === note.id ? 'text-red-600' : ''}" aria-label={confirmDeleteId === note.id ? "Confirm note deletion" : "Delete note"} onclick={() => remove(note.id)}>
                            <Trash2 class="size-3.5" />{confirmDeleteId === note.id ? " Delete?" : ""}
                        </Button>
                    </footer>
                </article>
            {:else}
                <div class="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-sm" data-testid="notes-empty">
                    <span class="text-3xl" aria-hidden="true">📝</span>
                    <p>No notes yet.</p>
                    <p class="text-xs">Use the note button on a chart, or right-click a data point, to capture what you find.</p>
                </div>
            {/each}
        </div>

        <Sheet.Footer class="flex-row gap-2 border-t p-3">
            <Button size="sm" variant="outline" class="gap-1" onclick={() => exportAs("json")} data-testid="export-json"><Download class="size-3.5" /> JSON</Button>
            <Button size="sm" variant="outline" class="gap-1" onclick={() => exportAs("md")} data-testid="export-md"><Download class="size-3.5" /> Markdown</Button>
            <Button size="sm" variant="ghost" class="ml-auto gap-1" onclick={() => fileInput.click()}><Upload class="size-3.5" /> Import</Button>
            <input bind:this={fileInput} type="file" accept="application/json,.json" class="hidden" onchange={onImport} data-testid="import-input" />
        </Sheet.Footer>
    </Sheet.Content>
</Sheet.Root>

<style>
    .chip {
        border: 1px solid var(--border);
        border-radius: 9999px;
        padding: 0.15rem 0.6rem;
        font-size: 0.75rem;
        cursor: pointer;
    }
    .chip-active {
        background: color-mix(in srgb, var(--kind, var(--primary)) 18%, transparent);
        border-color: var(--kind, var(--primary));
        font-weight: 600;
    }
    .note-card {
        border: 1px solid var(--border);
        border-left: 4px solid var(--kind);
        border-radius: 0.5rem;
        padding: 0.75rem;
        background: var(--card);
        transition: box-shadow 0.2s ease;
    }
    .note-card:hover {
        box-shadow: 0 4px 14px rgb(0 0 0 / 0.08);
    }
    .note-resolved {
        opacity: 0.65;
    }
    .note-focus {
        box-shadow: 0 0 0 2px var(--kind);
    }
    .note-body :global(p) { margin: 0.25rem 0; }
    .note-body :global(ul) { list-style: disc; padding-left: 1.1rem; }
    .note-body :global(ol) { list-style: decimal; padding-left: 1.1rem; }
    .note-body :global(h3), .note-body :global(h4), .note-body :global(h5) { font-weight: 700; }
    .note-body :global(blockquote) { border-left: 3px solid var(--border); padding-left: 0.6rem; color: var(--muted-foreground); }
    .note-body :global(code) { background: var(--muted); border-radius: 0.2rem; padding: 0 0.2rem; }
    .note-body :global(a) { color: var(--primary); text-decoration: underline; }
</style>
