<script>
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { getDataSourceByName, dataSourcesIndex } from '$lib/zelij_utils/stores';
    import { ensureSource } from "$lib/zelij_utils/data_loading";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Skeleton } from "$lib/components/ui/skeleton/index.js";
    import { paginateData, getRowCount } from "$lib/zelij_utils/duckdb";
    import DataTable from "$custom_ui/data_table/data_table.svelte";
    import { renderComponent } from "$lib/components/ui/data-table/index.js";

    const dataSourceName = $derived(page.params.data_source_name);
    // reads the store so the page updates when columns arrive after the source is loaded
    let dataSource = $derived.by(() => { $dataSourcesIndex; return getDataSourceByName(dataSourceName); });
    let pagination = $state({ pageIndex: 0, pageSize: 20 });
	let sorting = $state([]);
	let rowCount = $state();
    let columnVisibility = $state({});
    let datasetColumns = $derived(dataSource.columns ?? []);
    let attempt = $state(0);
    let columns = $derived(processTableColumns(datasetColumns));


	async function fetchData() {
		if (!dataSourceName) {
            return { arrowTable: null, rowCount: 0 };
        }
		const arrowTable = await paginateData(dataSourceName, columnVisibility, pagination, sorting);
		const rowCount = await getRowCount(dataSourceName);
		return {arrowTable, rowCount};

	}

    function getDataFromArrowTable(table) {
        if (!table) return [];
        const data = table.toArray().map((row) => row.toJSON());
        return data;
    }

    function getColumnsFromArrowTable(table) {
        if (!table) return [];
        const columns = table.schema.fields.map((field) => ({
            accessorKey: field.name,
            header: field.name,
            enableSorting: true,
        }));
        return columns;
    }

    function processTableColumns(dataset_columns) {
        return datasetColumns.map(col => ({
            accessorKey: col.label,
            header: col.label,
            enableSorting: true,
            enableHiding: true,
        }));
    }


</script>
{#key attempt}
    <div class="h-full flex flex-col grow overflow-hidden">
        <div class="flex flex-col items-center h-full grow overflow-hidden">
            {#await ensureSource(dataSourceName)}
                <div class="w-full space-y-3 p-6" aria-busy="true">
                    <Skeleton class="h-8 w-64" />
                    <Skeleton class="h-64 w-full" />
                </div>
            {:then}
                <!-- fetchData() reads pagination/sorting synchronously, so the table refetches when they change -->
                {#await fetchData() then {arrowTable, rowCount}}
                    {@const data = getDataFromArrowTable(arrowTable)}
                    {@const datasetLabel = dataSource.label}
                    <DataTable
                        {datasetLabel}
                        {data}
                        {rowCount}
                        {columns}
                        bind:columnVisibility
                        bind:pagination
                        bind:sorting
                    />
                {:catch error}
                    <p class="text-destructive p-6 text-sm" role="alert">{error?.message ?? error}</p>
                {/await}
            {:catch error}
                <div class="flex flex-col items-center gap-3 p-8 text-center" role="alert">
                    <p class="text-destructive text-sm">{error?.message ?? error}</p>
                    <Button variant="outline" onclick={() => attempt++}>Try again</Button>
                </div>
            {/await}
        </div>
    </div>
{/key}