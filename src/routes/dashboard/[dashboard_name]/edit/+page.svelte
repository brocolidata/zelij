<script>
    import { page } from "$app/state";
    import EditDashboard from "$custom_ui/pages/edit_dashboard.svelte";
    import { updateDashboard } from "$lib/zelij_utils/stores";

    let dashboardName = $derived(page.params.dashboard_name);

    function saveDashboard(dashboardState) {
        updateDashboard(dashboardName, dashboardState);
    }
</script>

{#key dashboardName}
    <EditDashboard
        {dashboardName}
        onSave={(dashboardState) => saveDashboard(dashboardState)}
    />
{/key}
