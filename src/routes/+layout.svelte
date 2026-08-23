<script lang="ts">
	import '#lib/asset/style/app.css';
	import { onMount } from 'svelte';
	import { initWashFoundation } from '#lib/tool/wash';
	import { ensureDb } from '#lib/tool/db/repository';
	import { initNativeChrome } from '#lib/tool/native-chrome';
	import { startArtworkLifecycle } from '#lib/tool/library/artwork-lifecycle';

	let { children } = $props();

	onMount(() => {
		const wash = initWashFoundation();
		const disposeChrome = initNativeChrome();
		let disposeArt: (() => void) | null = null;
		void ensureDb().then(() => {
			disposeArt = startArtworkLifecycle();
		});
		return () => {
			disposeArt?.();
			disposeChrome();
			wash.destroy();
		};
	});
</script>

{@render children()}
