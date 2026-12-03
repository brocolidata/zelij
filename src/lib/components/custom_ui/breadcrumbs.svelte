<script>
	import { base } from "$app/paths";
	import { page } from "$app/state";
	import { ChevronRight, House } from "@lucide/svelte";
	import { buildBreadcrumbs } from "$lib/zelij_utils/breadcrumbs.js";
	import { dashboardsIndex, dataAppsIndex, dataSourcesIndex } from "$lib/zelij_utils/stores";

	// reading the stores keeps labels in sync with edits
	let trail = $derived.by(() => {
		const find = (list, name) => list.find((x) => x.name === name)?.label;
		return buildBreadcrumbs(page.route.id, page.params, base, {
			dashboard: (n) => find($dashboardsIndex, n),
			dataApp: (n) => find($dataAppsIndex, n),
			dataSource: (n) => find($dataSourcesIndex, n),
		});
	});
</script>

{#if trail.length}
	<nav aria-label="Breadcrumb" class="text-muted-foreground flex flex-wrap items-center gap-1 px-4 pt-3 text-sm" data-testid="breadcrumbs">
		<a href="{base}/" class="hover:text-foreground flex items-center gap-1" aria-label="Home"><House class="size-3.5" /></a>
		{#each trail as crumb, i (i)}
			<ChevronRight class="size-3.5 opacity-50" aria-hidden="true" />
			{#if crumb.href}
				<a href={crumb.href} class="hover:text-foreground hover:underline">{crumb.label}</a>
			{:else}
				<span class="text-foreground font-medium" aria-current="page">{crumb.label}</span>
			{/if}
		{/each}
	</nav>
{/if}
