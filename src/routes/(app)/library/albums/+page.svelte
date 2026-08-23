<script lang="ts">
	import { onMount } from 'svelte';
	import { listAlbums } from '#lib/tool/db/repository';
	import type { AlbumRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let albums = $state<AlbumRow[]>([]);
	onMount(async () => {
		albums = await listAlbums();
	});
</script>

<svelte:head>
	<title>Albums · {APP_DISPLAY_NAME}</title>
</svelte:head>

<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
	{#each albums as album}
		<a href="/album/{album.id}" class="wash-panel cursor-pointer p-3 hover:bg-primary/15">
			<div class="mb-2 aspect-square rounded-lg bg-base-300"></div>
			<p class="truncate font-semibold">{album.name}</p>
			<p class="truncate text-xs text-base-content/55">{album.artistName}</p>
		</a>
	{/each}
</div>
{#if !albums.length}
	<p class="text-sm text-base-content/55">No albums yet.</p>
{/if}
