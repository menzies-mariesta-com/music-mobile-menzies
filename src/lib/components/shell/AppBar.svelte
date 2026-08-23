<script lang="ts">
	import type { Snippet } from 'svelte';
	import { washRecipes } from '#lib/tool/wash-recipes';

	let {
		title,
		subtitle,
		children
	}: {
		title: string;
		subtitle?: string;
		children?: Snippet;
	} = $props();
</script>

<header
	class="app-bar {washRecipes.navbar} z-40 mb-3 flex min-h-12 shrink-0 items-center gap-2 px-0 py-0"
>
	<div class="flex min-w-0 flex-1 flex-col justify-center">
		<p class="text-[10px] font-medium uppercase tracking-widest text-primary/80">Menzies</p>
		<h1 class="truncate text-lg font-bold leading-tight tracking-tight">{title}</h1>
		{#if subtitle}
			<p class="truncate text-xs text-base-content/55">{subtitle}</p>
		{/if}
	</div>
	{#if children}
		<div class="flex shrink-0 items-center gap-1">
			{@render children()}
		</div>
	{/if}
</header>
