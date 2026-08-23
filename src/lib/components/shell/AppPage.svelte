<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		bar,
		children
	}: {
		/** Fixed top chrome (AppBar + tabs). */
		bar: Snippet;
		/** Scrollable page body between AppBar and bottom dock. */
		children: Snippet;
	} = $props();
</script>

<div class="app-page flex min-h-0 w-full flex-1 flex-col overflow-hidden">
	<div class="app-page-header shrink-0">
		{@render bar()}
	</div>
	<div class="app-page-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
		{@render children()}
	</div>
</div>
