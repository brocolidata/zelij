<script>
    import EditDashboard from "$custom_ui/pages/edit_dashboard.svelte";
    import { saveDashboard } from "$lib/zelij_utils/stores";
</script>

<EditDashboard onSave={(dashboardState) => saveDashboard(dashboardState)} />
