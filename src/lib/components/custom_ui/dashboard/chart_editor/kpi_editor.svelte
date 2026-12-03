<script>
    import Combobox from "$custom_ui/combobox.svelte";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import { Label } from "$lib/components/ui/label/index.js";
    import * as Alert from "$lib/components/ui/alert/index.js";
    import { CircleAlert, Save } from "@lucide/svelte";
    import { aggregationOptions, getDataSourceOptions } from "$lib/zelij_utils/charts_utils";
    import { getDatasetColumns, dataSourcesIndex } from "$lib/zelij_utils/stores";
    import { ensureSource } from "$lib/zelij_utils/data_loading";

    let { configuration = $bindable(), onSave } = $props();

    // only reuse an existing configuration if it is a KPI one (the sheet shares the object between editors)
    const initial = configuration?.metric ? configuration : {};
    let dataset = $state(initial.dataset ?? "");
    let label = $state(initial.label ?? "");
    let column = $state(initial.metric?.column ?? "");
    let aggregation = $state(initial.metric?.aggregation ?? "");
    let formatType = $state(initial.number_format?.type ?? "");
    let currency = $state(initial.number_format?.currency ?? "");
    let decimals = $state(initial.number_format?.decimals ?? 2);
    let trendDimension = $state(initial.trend?.dimension ?? "");
    let trendGrain = $state(initial.trend?.grain ?? "month");
    let sourceError = $state(null);

    const dataSourceOptions = getDataSourceOptions($dataSourcesIndex);
    // reads the store so columns appear once the (lazily loaded) source is ready
    let columns = $derived.by(() => { $dataSourcesIndex; return getDatasetColumns(dataset) ?? []; });
    let trendOptions = $derived([{ label: "(none)", value: "" }, ...columns]);
    const grainOptions = [
        { label: "Day", value: "day" },
        { label: "Week", value: "week" },
        { label: "Month", value: "month" },
        { label: "Quarter", value: "quarter" },
        { label: "Year", value: "year" },
    ];
    const formatOptions = [
        { label: "Automatic (1.2K)", value: "" },
        { label: "Integer", value: "integer" },
        { label: "Decimals", value: "decimals" },
        { label: "Currency", value: "currency" },
    ];

    $effect(() => {
        sourceError = null;
        if (dataset) ensureSource(dataset).catch((e) => (sourceError = e?.message ?? String(e)));
    });

    let valid = $derived(!!dataset && !!column && !!aggregation && !!label.trim());

    function save() {
        configuration = {
            dataset,
            label: label.trim(),
            metric: { column, aggregation },
            number_format: formatType ? { type: formatType, ...(formatType === "currency" ? { currency } : {}), ...(formatType !== "integer" ? { decimals: Number(decimals) } : {}) } : undefined,
            trend: trendDimension ? { dimension: trendDimension, grain: trendGrain } : null,
        };
        onSave();
    }
</script>

<div class="space-y-3 px-4 py-4" data-testid="kpi-editor">
    <p class="text-muted-foreground text-sm">A KPI shows one headline number, with an optional trend sparkline and change.</p>

    {#if sourceError}
        <Alert.Root variant="destructive">
            <CircleAlert class="size-4" />
            <Alert.Title>Data source unavailable</Alert.Title>
            <Alert.Description>{sourceError}</Alert.Description>
        </Alert.Root>
    {/if}

    <div class="grid grid-cols-[7rem_1fr] items-center gap-2">
        <Label for="kpi-label">Label</Label>
        <Input id="kpi-label" bind:value={label} placeholder="e.g. Total sales" />

        <Label>Dataset</Label>
        <Combobox boxOptions={dataSourceOptions} objectName="data source" bind:value={dataset} />

        {#if dataset}
            <Label>Column</Label>
            <Combobox boxOptions={columns} objectName="column" bind:value={column} />
            <Label>Aggregation</Label>
            <Combobox boxOptions={aggregationOptions} objectName="aggregation" bind:value={aggregation} />
            <Label>Format</Label>
            <Combobox boxOptions={formatOptions} objectName="format" bind:value={formatType} />
            {#if formatType === "currency"}
                <Label for="kpi-currency">Currency</Label>
                <Input id="kpi-currency" bind:value={currency} placeholder="€" />
            {/if}
            {#if formatType === "decimals" || formatType === "currency"}
                <Label for="kpi-decimals">Decimals</Label>
                <Input id="kpi-decimals" type="number" min="0" max="10" bind:value={decimals} />
            {/if}
            <Label>Trend by</Label>
            <Combobox boxOptions={trendOptions} objectName="trend dimension" bind:value={trendDimension} />
            {#if trendDimension}
                <Label>Per</Label>
                <Combobox boxOptions={grainOptions} objectName="time grain" bind:value={trendGrain} />
            {/if}
        {/if}
    </div>

    <Button variant="secondary" onclick={save} disabled={!valid} class="mt-2 flex items-center">
        <Save class="mr-2 size-4" /> Save KPI
    </Button>
</div>
