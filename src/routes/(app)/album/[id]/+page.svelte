<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import { getAlbum, tracksForAlbum } from '#lib/tool/db/repository';
	import { playTracks } from '#lib/store/state/player';
	import type { AlbumRow, TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let album = $state<AlbumRow | null>(null);
	let tracks = $state<TrackRow[]>([]);

	onMount(async () => {
		const id = $page.params.id!;
		album = await getAlbum(id);
		tracks = await tracksForAlbum(id);
	});
</script>

<svelte:head>
	<title>{album?.name || 'Album'} · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if album}
	<AppPage>
		{#snippet bar()}
			<AppBar
				title={album.name}
				subtitle="{album.artistName}{album.year ? ` · ${album.year}` : ''}"
			/>
		{/snippet}
		<header class="mb-4">
		<div class="mb-3 aspect-square max-w-xs rounded-2xl bg-base-300 now-playing-art"></div>
		<button
			type="button"
			class="btn btn-primary cursor-pointer ripple"
			onclick={() => void playTracks(tracks, 0)}
			disabled={!tracks.length}>Play</button
		>
	</header>
	{#each tracks as track, i}
		<TrackListItem {track} index={i} tracks={tracks} showArtist={false} />
	{/each}
	</AppPage>
{:else}
	<AppPage>
		{#snippet bar()}
			<AppBar title="Album" />
		{/snippet}
		<p class="text-sm text-base-content/55">Album not found.</p>
	</AppPage>
{/if}
