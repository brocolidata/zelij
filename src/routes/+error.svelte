<script>
	import { page } from "$app/state";
	import { base } from "$app/paths";
	import BrandHero from "$custom_ui/brand_hero.svelte";
	import { Button } from "$lib/components/ui/button/index.js";
</script>

<div class="p-6">
	<BrandHero
		compact
		title={page.status === 404 ? "Page not found" : "Something went wrong"}
		tagline={String(page.status)}
		subtitle={page.status === 404 ? "That page doesn't exist, or the dashboard was removed." : (page.error?.message ?? "")}
	>
		<a href="{base}/"><Button class="bg-brand-green hover:bg-brand-green-light font-semibold text-black">Back to home</Button></a>
	</BrandHero>
</div>
