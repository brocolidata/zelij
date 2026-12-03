<script>
    import { PencilRuler, Telescope } from "@lucide/svelte";

    let { info } = $props(); // result of getDashboardMode()
</script>

<div class="mode-switch" role="tablist" aria-label="Dashboard mode" data-testid="mode-switch" data-mode={info.mode}>
    <a
        role="tab"
        class="mode-tab mode-build"
        class:active={info.mode === "build"}
        aria-selected={info.mode === "build"}
        aria-label="Build"
        title="Build: design the dashboard"
        href={info.buildURL ?? undefined}
        aria-current={info.mode === "build" ? "page" : undefined}
        data-sveltekit-noscroll
    >
        <PencilRuler class="size-4" /> <span class="hidden sm:inline">Build</span>
    </a>
    <a
        role="tab"
        class="mode-tab mode-analyze"
        class:active={info.mode === "analyze"}
        class:disabled={!info.analyzeURL}
        aria-selected={info.mode === "analyze"}
        aria-label="Analyze"
        aria-disabled={!info.analyzeURL}
        title={info.analyzeURL ? "Analyze: explore the dashboard and take notes" : "Save the dashboard first"}
        href={info.analyzeURL ?? undefined}
        aria-current={info.mode === "analyze" ? "page" : undefined}
        data-sveltekit-noscroll
    >
        <Telescope class="size-4" /> <span class="hidden sm:inline">Analyze</span>
    </a>
</div>

<style>
    .mode-switch {
        display: inline-flex;
        gap: 2px;
        padding: 3px;
        border-radius: 9999px;
        background: var(--muted);
    }
    .mode-tab {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        border-radius: 9999px;
        padding: 0.3rem 0.9rem;
        font-size: 0.85rem;
        font-weight: 500;
        color: var(--muted-foreground);
        transition: all 0.2s ease;
    }
    .mode-tab:not(.active):not(.disabled):hover {
        color: var(--foreground);
    }
    .mode-tab.active {
        background: var(--background);
        box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
        font-weight: 600;
    }
    /* Build = tile blue (structure), Analyze = logo green (insight) */
    .mode-build.active {
        color: var(--primary);
    }
    .mode-analyze.active {
        color: #1f7a37;
    }
    :global(.dark) .mode-analyze.active {
        color: var(--brand-green-light);
    }
    .mode-tab.disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }
</style>
