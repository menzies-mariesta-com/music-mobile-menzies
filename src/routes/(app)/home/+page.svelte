<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import PlayStatsSections from '#lib/components/library/PlayStatsSections.svelte';
	import { favoritePlayed, refreshPlayStats } from '#lib/store/state/play-stats';
	import { getSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
	import ListMusic from '@lucide/svelte/icons/list-music';

	let hasLibrary = $state(false);
	const favs = $derived($favoritePlayed);

	onMount(() => {
		void (async () => {
			const s = await getSettings();
			hasLibrary = Boolean(s.libraryFolderUri);
			await refreshPlayStats();
		})();
	});
</script>

<svelte:head>
	<title>Home · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title={APP_DISPLAY_NAME} subtitle="Your local library. Offline first.">
			<div class="tooltip tooltip-primary tooltip-right" data-tip="Queue">
				<a
					href="/queue"
					class="btn btn-ghost btn-square btn-sm btn-primary cursor-pointer"
					aria-label="Queue"
				>
					<ListMusic class="h-5 w-5" aria-hidden="true" />
				</a>
			</div>
		</AppBar>
	{/snippet}

	{#if !hasLibrary}
	<div class="wash-panel mb-6 p-4">
		<p class="mb-3 text-sm">Pick a folder of music files to build your library.</p>
		<a href="/settings/library" class="btn btn-primary cursor-pointer ripple">Choose music folder</a>
	</div>
{/if}

{#if favs.length}
	<section class="mb-6">
		<h2 class="mb-2 text-lg font-bold">Favorites</h2>
		{#each favs.slice(0, 8) as track, i (track.id)}
			<TrackListItem {track} index={i} tracks={favs} />
		{/each}
	</section>
{/if}

<PlayStatsSections />
</AppPage>
