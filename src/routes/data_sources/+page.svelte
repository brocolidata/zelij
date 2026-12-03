<script lang="ts">
    import { base } from "$app/paths";
    import * as Card from "$lib/components/ui/card/index.js";
    import { Button } from "$lib/components/ui/button/index.js";
    import { dataSourcesIndex, sourceStatus } from "$lib/zelij_utils/stores";
    import { retrySource } from "$lib/zelij_utils/data_loading";

    const stateLabel = { loading: "Loading…", ready: "Loaded", error: "Failed to load" };
</script>

<div class="p-6 space-y-12">
    <section>
        <h2 class="text-2xl font-bold mb-4">Data Sources</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {#each $dataSourcesIndex as dataSource (dataSource.name)}
                {@const status = $sourceStatus[dataSource.name]}
                <a href="{base}/data_sources/{dataSource.name}" class="card" data-testid="data-source-card">
                    <Card.Root>
                        <Card.Header>
                            <Card.Title>{dataSource.label}</Card.Title>
                        </Card.Header>
                        <Card.Content>
                            <p class="text-sm font-medium leading-none">{dataSource?.description || " "}</p>
                            {#if status?.state === "error"}
                                <p class="text-destructive mt-2 text-sm" role="alert">{status.error}</p>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    class="mt-2"
                                    onclick={(e) => { e.preventDefault(); retrySource(dataSource.name).catch(() => {}); }}
                                >
                                    Retry
                                </Button>
                            {/if}
                        </Card.Content>
                        <Card.Footer class="flex justify-between">
                            <p class="text-muted-foreground text-sm">{dataSource?.path || 'in-memory'}</p>
                            <p class="text-muted-foreground text-xs" data-testid="source-status">
                                {status ? stateLabel[status.state] : "Loads when first used"}
                            </p>
                        </Card.Footer>
                    </Card.Root>
                </a>
            {/each}
        </div>
    </section>
</div>
