<script>
	import { base } from "$app/paths";

	let { title = "Zelij", tagline = "BI-as-Code", subtitle = "", compact = false, children } = $props();
</script>

<!-- Brand hero: the banner's black field, the tile lattice, the logo, the thin wordmark and the green serif tagline -->
<section
	class="brand-hero relative isolate overflow-hidden rounded-2xl text-brand-paper {compact ? 'px-6 py-8' : 'px-6 py-12 sm:py-16'}"
	data-testid="brand-hero"
>
	<div class="brand-lattice absolute inset-0 -z-10 opacity-90 dark" aria-hidden="true"></div>
	<div class="brand-glow absolute inset-0 -z-10" aria-hidden="true"></div>

	<div class="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
		<img src="{base}/zelij_logo.svg" alt="" class="hero-logo {compact ? 'size-14' : 'size-20 sm:size-24'}" />
		<h1 class="brand-wordmark {compact ? 'text-4xl' : 'text-5xl sm:text-6xl'}" data-testid="brand-title">{title}</h1>
		{#if tagline}<p class="brand-tagline text-lg sm:text-xl">{tagline}</p>{/if}
		{#if subtitle}<p class="text-brand-paper/70 max-w-xl text-sm sm:text-base">{subtitle}</p>{/if}
		{#if children}<div class="mt-3 flex flex-wrap justify-center gap-3">{@render children()}</div>{/if}
	</div>
</section>

<style>
	.brand-hero {
		background-color: var(--brand-ink);
	}
	.hero-logo {
		filter: drop-shadow(0 6px 24px color-mix(in oklab, var(--brand-blue) 55%, transparent));
		animation: hero-float 6s ease-in-out infinite;
	}
	@keyframes hero-float {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(-4px); }
	}
	@media (prefers-reduced-motion: reduce) {
		.hero-logo { animation: none; }
	}
</style>
