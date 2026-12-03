<script lang="ts">
	import "../app.css";
	import SiteHeader from "$custom_ui/app_header.svelte";
	import { ModeWatcher } from "mode-watcher";
	import { onMount } from "svelte";
	import { initializeAppStores, dataLoaded } from "$lib/zelij_utils/stores";
	import { loadConfig } from "$lib/zelij_utils/zelij_config";
	import { Toaster } from "svelte-sonner";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Skeleton } from "$lib/components/ui/skeleton/index.js";
	import { base } from "$app/paths";
	import Breadcrumbs from "$custom_ui/breadcrumbs.svelte";

	let { children } = $props();
	let appReady = $state(false);
	let error: Error | null = $state(null);

	/**
	 * Loads the configuration and fills the stores. Data sources are NOT loaded here:
	 * each one is loaded on demand (and in parallel) by the tiles/pages that need it.
	 */
	async function initialize() {
		error = null;
		try {
			await loadConfig();
			initializeAppStores();
			dataLoaded.set(true); // stores are ready (config + persisted assets)
			appReady = true;
		} catch (e) {
			error = e as Error;
			console.error("Initialization failed:", e);
		}
	}

	onMount(initialize);
</script>

<Toaster position="top-center" />
<ModeWatcher />
<div class="min-h-screen flex flex-col">
	{#if appReady}
		<SiteHeader />
		<Breadcrumbs />
		<main class="grow flex flex-col overflow-hidden">
			<div class="w-full h-full" id="page">
				{@render children?.()}
			</div>
		</main>
	{:else if error}
		<div class="brand-lattice flex grow flex-col items-center justify-center gap-4 p-8 text-center" role="alert">
			<img src="{base}/zelij_logo.svg" alt="" class="size-16" />
			<h1 class="brand-wordmark text-3xl">Zelij couldn't start</h1>
			<p class="text-muted-foreground max-w-xl text-sm">{error.message}</p>
			<Button onclick={initialize}>Try again</Button>
		</div>
	{:else}
		<!-- app shell skeleton while the configuration loads -->
		<div class="border-border/40 flex h-14 items-center gap-4 border-b px-4" aria-busy="true">
			<img src="{base}/zelij_logo.svg" alt="" class="boot-logo size-8" />
			<span class="brand-wordmark text-xl">Zelij</span>
			<Skeleton class="h-4 w-24" />
		</div>
		<div class="space-y-6 p-6" aria-label="Loading">
			<Skeleton class="h-8 w-64" />
			<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{#each [0, 1, 2] as i (i)}
					<Skeleton class="h-32 rounded-xl" />
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.boot-logo {
		animation: boot-pulse 1.4s ease-in-out infinite;
	}
	@keyframes boot-pulse {
		0%, 100% { opacity: 0.55; transform: scale(0.94); }
		50% { opacity: 1; transform: scale(1); }
	}
	@media (prefers-reduced-motion: reduce) {
		.boot-logo { animation: none; }
	}
</style>
