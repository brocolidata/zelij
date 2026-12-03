<script>
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import { Label } from "$lib/components/ui/label/index.js";
    import { toast } from "svelte-sonner";
    import { NOTE_KINDS, describeContext } from "$lib/zelij_utils/notes.js";
    import { addNote, editNote } from "$lib/zelij_utils/stores";

    // draft: { dashboard, dataApp, tileID, tileTitle, point, image, filters } for a new note; editing: an existing note
    let { open = $bindable(false), draft = null, editing = null, onSaved } = $props();

    let kind = $state("observation");
    let text = $state("");
    let tags = $state("");

    let source = $derived(editing ?? draft);
    let context = $derived(source ? describeContext(source) : []);

    $effect(() => {
        if (open) {
            kind = editing?.kind ?? "observation";
            text = editing?.text ?? "";
            tags = (editing?.tags ?? []).join(", ");
        }
    });

    function save() {
        if (!text.trim()) return;
        let result;
        if (editing) {
            result = editNote(editing.id, { kind, text, tags });
        } else {
            result = addNote({ ...draft, kind, text, tags });
            toast.success("Note saved", { description: "It lives in this browser. Export from the Notebook to keep a copy." });
        }
        if (!result.ok) {
            toast.error("Could not save: browser storage is full", { description: "Export your notes and delete some." });
        } else if (result.droppedImages) {
            toast.warning("Browser storage is nearly full", {
                description: `Chart images of ${result.droppedImages} older note(s) were dropped. Export your notes.`,
            });
        }
        open = false;
        onSaved?.();
    }

    function onKeydown(e) {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") save();
    }
</script>

<Dialog.Root bind:open>
    <Dialog.Content class="sm:max-w-[520px]" data-testid="note-composer">
        <Dialog.Header>
            <Dialog.Title>{editing ? "Edit note" : "New note"}</Dialog.Title>
            <Dialog.Description>
                {#if source?.tileTitle}About “{source.tileTitle}”.{:else}About this dashboard.{/if}
                The current filters are saved with the note, so you can come back to this exact view.
            </Dialog.Description>
        </Dialog.Header>

        <div class="grid gap-3 py-1">
            <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Note type">
                {#each NOTE_KINDS as k (k.value)}
                    <button
                        type="button"
                        role="radio"
                        aria-checked={kind === k.value}
                        class="kind-chip"
                        class:kind-active={kind === k.value}
                        style="--kind: {k.color}"
                        onclick={() => (kind = k.value)}
                    >
                        <span aria-hidden="true">{k.icon}</span> {k.label}
                    </button>
                {/each}
            </div>

            {#if context.length}
                <div class="flex flex-wrap gap-1.5 text-xs" data-testid="note-context">
                    {#each context as c (c)}
                        <span class="bg-muted text-muted-foreground rounded-full px-2 py-0.5">{c}</span>
                    {/each}
                </div>
            {/if}

            {#if source?.image}
                <img src={source.image} alt="Chart at the time of the note" class="max-h-40 w-full rounded-md border object-contain" />
            {/if}

            <textarea
                bind:value={text}
                onkeydown={onKeydown}
                rows="5"
                placeholder="What do you see? Markdown is supported (**bold**, lists, links)…"
                aria-label="Note text"
                class="border-input bg-background focus-visible:ring-ring w-full resize-y rounded-md border p-2 text-sm outline-none focus-visible:ring-2"
            ></textarea>

            <div class="grid grid-cols-[auto_1fr] items-center gap-2">
                <Label for="note-tags" class="text-sm">Tags</Label>
                <Input id="note-tags" bind:value={tags} placeholder="comma, separated, tags" />
            </div>
        </div>

        <Dialog.Footer>
            <Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
            <Button onclick={save} disabled={!text.trim()}>{editing ? "Save changes" : "Save note"}</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<style>
    .kind-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        border: 1px solid var(--border);
        border-radius: 9999px;
        padding: 0.25rem 0.75rem;
        font-size: 0.8rem;
        cursor: pointer;
        transition: all 0.15s ease;
    }
    .kind-chip:hover {
        border-color: var(--kind);
    }
    .kind-active {
        background: color-mix(in srgb, var(--kind) 18%, transparent);
        border-color: var(--kind);
        font-weight: 600;
    }
</style>
