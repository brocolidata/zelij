<script>
    import { getContext } from 'svelte';
    import { groupFilters, removeFilter as removeFromList } from '$lib/zelij_utils/filters.js';

    // onRemoveFilter: called for every removed filter so the owning tile can unselect it
    let { onRemoveFilter } = $props();

    const filtersStore = getContext('filters');

    let groupedDisplayFilters = $derived(groupFilters($filtersStore));

    function removeFilter(filterToRemove) {
        filtersStore.update((filters) => removeFromList(filters, filterToRemove));
        onRemoveFilter?.(filterToRemove);
    }

    function clearAll() {
        const all = [...$filtersStore];
        filtersStore.set([]);
        all.forEach((f) => onRemoveFilter?.(f));
    }

    /** TIMESTAMP_NS values are shown as readable dates. */
    function processValueType(filterObj) {
        if (filterObj.columnType === "TIMESTAMP_NS") {
            return new Date(Number(filterObj.value)).toLocaleString();
        }
        return filterObj.value;
    }
</script>

<!-- Only display the filter bar if there are active filters to show -->
{#if groupedDisplayFilters.length > 0}
    <div class="ml-4 mr-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto whitespace-nowrap" data-testid="filter-bar">
        <span class="font-semibold text-sm">Filters:</span>
        <!-- Iterate over each grouped filter (e.g., "status" filters, "customer" filters) -->
        {#each groupedDisplayFilters as group (group.key)}
            <div class="px-2 py-1 bg-popover rounded-full text-sm flex items-center gap-2 border">
                <!-- Display the column name for the entire group -->
                <span class="font-medium text-foreground">{group.column}:</span>
                <!-- Iterate over each individual value within this group -->
                {#each group.individualFilters as filter, i}
                    <!-- Process and display the individual filter value -->
                    {@const filterValue = processValueType(filter)}
                    <span class="text-foreground">{filterValue}</span>
                    <!-- Button to remove this specific filter value -->
                    <button
                        class="text-muted-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-ring rounded-full w-5 h-5 flex items-center justify-center"
                        aria-label="Remove filter {filter.column}: {filterValue}"
                        onclick={() => removeFilter(filter)}
                    >
                        ✕
                    </button>
                    <!-- Add a comma separator between values, but not after the last one -->
                    {#if i < group.individualFilters.length - 1}
                        <span class="text-muted-foreground">,</span>
                    {/if}
                {/each}
            </div>
        {/each}
        <button
            class="clear-all text-sm underline text-muted-foreground hover:text-foreground dark:hover:text-white"
            onclick={clearAll}
        >
            Clear all
        </button>
    </div>
{/if}

<style>
    /* Basic styling for the remove button to make it look clickable */
    button {
        background: none;
        border: none;
        cursor: pointer;
        font-size: 0.9em;
        line-height: 1;
        padding: 0;
        margin-left: 0.25rem; /* Small margin to separate from value */
    }
</style>
