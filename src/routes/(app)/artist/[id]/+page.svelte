<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import { tracksForArtist } from '#lib/tool/db/repository';
	import { playTracks } from '#lib/store/state/player';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let name = $state('');
	let tracks = $state<TrackRow[]>([]);

	onMount(async () => {
		name = decodeURIComponent($page.params.id!);
		tracks = await tracksForArtist(name);
	});
</script>

<svelte:head>
	<title>{name || 'Artist'} · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title={name || 'Artist'} subtitle="{tracks.length} songs" />
	{/snippet}

	<header class="mb-4">
	<div
		class="mb-3 flex h-28 w-28 items-center justify-center rounded-full bg-base-300 text-3xl font-bold"
	>
		{name.slice(0, 1).toUpperCase()}
	</div>
	<button
		type="button"
		class="btn btn-primary cursor-pointer ripple"
		onclick={() => void playTracks(tracks, 0)}
		disabled={!tracks.length}>Play</button
	>
</header>
{#each tracks as track, i}
	<TrackListItem {track} index={i} tracks={tracks} />
{/each}
</AppPage>
