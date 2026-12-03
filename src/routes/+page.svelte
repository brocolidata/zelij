<script>
	import { base } from '$app/paths';
	import * as Card from "$lib/components/ui/card/index.js";
	import { Button } from "$lib/components/ui/button/index.js";
	import BrandHero from "$custom_ui/brand_hero.svelte";
	import { dataAppsIndex, dashboardsIndex, dataSourcesIndex } from "$lib/zelij_utils/stores";
	import { LayoutGrid, Database } from "@lucide/svelte";
</script>

<div class="space-y-10 p-6">
	<BrandHero subtitle="Define your dashboards in YAML, build them once, then explore the data and keep your findings in notes.">
		<a href="#data-apps"><Button class="bg-brand-green hover:bg-brand-green-light gap-2 font-semibold text-black"><LayoutGrid class="size-4" /> Browse</Button></a>
		<a href="{base}/data_sources"><Button variant="outline" class="gap-2 border-white/25 bg-transparent text-brand-paper hover:bg-white/10 hover:text-white"><Database class="size-4" /> Data sources</Button></a>
	</BrandHero>

	<section id="data-apps" class="scroll-mt-20">
		<h2 class="mb-4 text-2xl font-semibold">Data apps</h2>
		<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each $dataAppsIndex as dataApp (dataApp.name)}
				<a href="{base}/data_app/{dataApp.name}" class="card">
					<Card.Root>
						<Card.Header>
							<Card.Title>{dataApp.label}</Card.Title>
						</Card.Header>
						<Card.Content>
							<p class="text-sm font-medium leading-none">{dataApp.description}</p>
						</Card.Content>
						<Card.Footer>
							<p class="text-muted-foreground text-sm">{dataApp.definition_source}</p>
						</Card.Footer>
					</Card.Root>
				</a>
			{:else}
				<p class="text-muted-foreground text-sm">No data apps yet. Use <strong>Add</strong> in the header to create one.</p>
			{/each}
		</div>
	</section>

	<section id="dashboards" class="scroll-mt-20" data-testid="home-dashboards">
		<h2 class="mb-4 text-2xl font-semibold">Dashboards</h2>
		<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each $dashboardsIndex as dashboard (dashboard.name)}
				<a href="{base}/dashboard/{dashboard.name}" class="card" data-testid="home-dashboard-card">
					<Card.Root>
						<Card.Header><Card.Title>{dashboard.label}</Card.Title></Card.Header>
						<Card.Content>
							<p class="text-sm font-medium leading-none">{dashboard.description || " "}</p>
						</Card.Content>
						<Card.Footer class="text-muted-foreground flex justify-between text-sm">
							<span>{dashboard.tiles?.length ?? 0} tile{(dashboard.tiles?.length ?? 0) === 1 ? "" : "s"}</span>
							<span>{dashboard.definition_source ?? "in-memory"}</span>
						</Card.Footer>
					</Card.Root>
				</a>
			{:else}
				<p class="text-muted-foreground text-sm">No dashboards yet. Use <strong>Add → Dashboard</strong> to build one.</p>
			{/each}
		</div>
	</section>

	<section id="data-sources" class="scroll-mt-20" data-testid="home-sources">
		<h2 class="mb-4 text-2xl font-semibold">Data sources</h2>
		<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each $dataSourcesIndex as source (source.name)}
				<a href="{base}/data_sources/{source.name}" class="card">
					<Card.Root>
						<Card.Header><Card.Title>{source.label}</Card.Title></Card.Header>
						<Card.Footer class="text-muted-foreground text-sm">{source.path || "in-memory"}</Card.Footer>
					</Card.Root>
				</a>
			{/each}
		</div>
	</section>
</div>
