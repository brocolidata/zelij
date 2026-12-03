<script>
    import { page } from "$app/state";
    import { base } from "$app/paths";
    import DisplayDashboard from "$custom_ui/pages/display_dashboard.svelte";

    let dashboardName = $derived(page.params.dashboard_name);
    let dataAppName = $derived(page.params.data_app_name);
    let editURL = $derived(`${base}/data_app/${dataAppName}/dashboard/${dashboardName}/edit`);
</script>

{#key `${dataAppName}/${dashboardName}`}
    <DisplayDashboard {dashboardName} {dataAppName} {editURL} />
{/key}
