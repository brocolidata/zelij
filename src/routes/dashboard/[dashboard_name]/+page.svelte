<script>
    import { page } from "$app/state";
    import DisplayDashboard from "$custom_ui/pages/display_dashboard.svelte";
    import { base } from '$app/paths';

    let dashboardName = $derived(page.params.dashboard_name);
    let editURL = $derived(`${base}/dashboard/${dashboardName}/edit`);
</script>

<!-- re-create the dashboard when navigating between dashboards -->
{#key dashboardName}
    <DisplayDashboard {dashboardName} {editURL} />
{/key}
