<script>
    import { page } from "$app/state";
    import EditDashboard from "$custom_ui/pages/edit_dashboard.svelte";
    import { saveDashboard as storeDashboard, addDashboardToDataApp } from "$lib/zelij_utils/stores";

    let dataAppName = $derived(page.params.data_app_name);

    function saveDashboard(dashboardState) {
        storeDashboard(dashboardState);
        addDashboardToDataApp(dataAppName, dashboardState.name);
    }
</script>

{#key dataAppName}
    <EditDashboard
        {dataAppName}
        onSave={(dashboardState) => saveDashboard(dashboardState)}
    />
{/key}
