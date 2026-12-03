<script>
    import { Button } from "$lib/components/ui/button/index.js";
    import { Save } from "@lucide/svelte";
    import { renderMarkdown } from "$lib/zelij_utils/markdown.js";

    let { configuration = $bindable(), onSave } = $props();

    let content = $state(typeof configuration?.content === "string" ? configuration.content : "");

    function save() {
        configuration = { content };
        onSave();
    }
</script>

<div class="space-y-3 px-4 py-4" data-testid="text-editor">
    <p class="text-muted-foreground text-sm">Add context, a title or a short story to your dashboard. Markdown is supported.</p>
    <textarea
        bind:value={content}
        rows="8"
        aria-label="Text tile content"
        placeholder={"# Section title\nSome **context** for the charts below…"}
        class="border-input bg-background focus-visible:ring-ring w-full resize-y rounded-md border p-2 font-mono text-sm outline-none focus-visible:ring-2"
    ></textarea>
    {#if content.trim()}
        <div class="rounded-md border p-3 text-sm">
            <p class="text-muted-foreground mb-1 text-xs uppercase tracking-wide">Preview</p>
            {@html renderMarkdown(content)}
        </div>
    {/if}
    <Button variant="secondary" onclick={save} disabled={!content.trim()} class="flex items-center">
        <Save class="mr-2 size-4" /> Save text
    </Button>
</div>
