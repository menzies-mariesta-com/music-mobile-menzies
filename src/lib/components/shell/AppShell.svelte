<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/stores';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import BottomNav from '#lib/components/shell/BottomNav.svelte';
	import MiniPlayer from '#lib/components/shell/MiniPlayer.svelte';
	import WashAtmosphere from '#lib/components/shell/WashAtmosphere.svelte';
	import { playerError } from '#lib/store/state/player';

	let { children } = $props();

	const onNowPlaying = $derived($page.url.pathname === '/now-playing');
	const showMiniPlayer = $derived(!onNowPlaying);

	let clearTimer: ReturnType<typeof setTimeout> | null = null;
	const unsub = playerError.subscribe((msg) => {
		if (clearTimer) clearTimeout(clearTimer);
		clearTimer = null;
		if (msg) {
			clearTimer = setTimeout(() => playerError.set(null), 4500);
		}
	});
	onDestroy(() => {
		unsub();
		if (clearTimer) clearTimeout(clearTimer);
	});
</script>

<div class="page-wash paper-grain relative flex h-dvh min-h-dvh w-full flex-col overflow-hidden">
	<WashAtmosphere />
	<main
		class="app-shell-main relative z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden {onNowPlaying
			? 'is-now-playing'
			: ''}"
	>
		{@render children()}
	</main>
	<div class="relative z-20 w-full shrink-0">
		{#if showMiniPlayer}
			<MiniPlayer />
		{/if}
		<BottomNav />
	</div>
	{#if $playerError}
		<div class="toast toast-bottom toast-end z-[100]">
			<div class="alert alert-error shadow-lg">
				<CircleX class="h-5 w-5 shrink-0" />
				<span>{$playerError}</span>
			</div>
		</div>
	{/if}
</div>
