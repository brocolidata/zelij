<script>
    import * as Sheet from "$lib/components/ui/sheet/index.js";
    import * as Tabs from "$lib/components/ui/tabs/index.js";
    import AdvancedEditor from "$custom_ui/dashboard/chart_editor/advanced_editor.svelte";
    import UiEditor from "$custom_ui/dashboard/chart_editor/ui_editor.svelte";
    import KpiEditor from "$custom_ui/dashboard/chart_editor/kpi_editor.svelte";
    import TextEditor from "$custom_ui/dashboard/chart_editor/text_editor.svelte";

    let {
        remove,
        chartConfiguration = $bindable(),
        onSave,
        autoOpen = false
    } = $props();
    let chartConfigurationType = $state(chartConfiguration?.type || "ui");
    // new (unconfigured) tiles open their editor right away
    // svelte-ignore state_referenced_locally
    let sheetOpen = $state(autoOpen);

    // two-step delete: first click asks for confirmation, second click (within 4s) deletes
    let confirmingDelete = $state(false);
    let confirmTimer;
    function onRemoveClick() {
        if (!confirmingDelete) {
            confirmingDelete = true;
            confirmTimer = setTimeout(() => (confirmingDelete = false), 4000);
            return;
        }
        clearTimeout(confirmTimer);
        confirmingDelete = false;
        remove();
    }

    function saveChart() {
        chartConfiguration.type = chartConfigurationType;
        onSave();
        // KPI / text tiles are small forms: close once saved (the chart editors stay open to keep tweaking)
        if (chartConfigurationType === "kpi" || chartConfigurationType === "text") sheetOpen = false;
    }

    function switchEditor() {
        chartConfiguration.type = chartConfigurationType;
    }
</script>

<div class="bg-muted shadow p-4">
    <Sheet.Root bind:open={sheetOpen}>
        <div class="tile-top-bar absolute top-2 right-2 flex items-center">
            <Sheet.Trigger class="mr-2">Edit</Sheet.Trigger>
            <button
                onpointerdown={(e) => e.stopPropagation()}
                onclick={onRemoveClick}
                class="remove"
                class:text-red-600={confirmingDelete}
                class:font-semibold={confirmingDelete}
                aria-label={confirmingDelete ? "Confirm tile deletion" : "Delete tile"}
                title="Delete tile"
            >
                {confirmingDelete ? "Delete tile?" : "✕"}
            </button>
        </div>

        <Tabs.Root bind:value={chartConfigurationType} onchange={switchEditor}>
            <Sheet.Content 
                class="h-full max-h-screen sm:h-auto w-screen sm:max-w-md"
            >
                <Sheet.Header class="flex-shrink-0">
                        <Tabs.List>
                            <Tabs.Trigger value="ui">Chart</Tabs.Trigger>
                            <Tabs.Trigger value="advanced">Advanced</Tabs.Trigger>
                            <Tabs.Trigger value="kpi">KPI</Tabs.Trigger>
                            <Tabs.Trigger value="text">Text</Tabs.Trigger>
                        </Tabs.List>
                </Sheet.Header>
                <div class="flex-grow overflow-y-auto">
                    <Tabs.Content value="ui">
                        <UiEditor bind:configuration={chartConfiguration.configuration} onSave={saveChart} />
                    </Tabs.Content>

                    <Tabs.Content value="advanced">
                        <AdvancedEditor bind:configuration={chartConfiguration.configuration} onSave={saveChart} />
                    </Tabs.Content>

                    <Tabs.Content value="kpi">
                        <KpiEditor bind:configuration={chartConfiguration.configuration} onSave={saveChart} />
                    </Tabs.Content>

                    <Tabs.Content value="text">
                        <TextEditor bind:configuration={chartConfiguration.configuration} onSave={saveChart} />
                    </Tabs.Content>
                </div>
            </Sheet.Content>
        </Tabs.Root>
    </Sheet.Root>
</div>
