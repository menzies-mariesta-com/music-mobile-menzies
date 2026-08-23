<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		bar,
		subheader,
		children
	}: {
		/** Fixed top chrome (AppBar title row). */
		bar: Snippet;
		/** Optional sticky row under AppBar (e.g. library section tabs). */
		subheader?: Snippet;
		/** Scrollable page body between header chrome and bottom dock. */
		children: Snippet;
	} = $props();
</script>

<div class="app-page flex min-h-0 w-full flex-1 flex-col">
	<div class="app-page-header shrink-0">
		{@render bar()}
		{#if subheader}
			<div class="app-page-subheader">
				{@render subheader()}
			</div>
		{/if}
	</div>
	<div class="app-page-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
		{@render children()}
	</div>
</div>
