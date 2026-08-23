<script lang="ts">
	import { onMount } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import { listTracks } from '#lib/tool/db/repository';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let tracks = $state<TrackRow[]>([]);
	let filter = $state('');

	const filtered = $derived(
		filter.trim()
			? tracks.filter(
					(t) =>
						t.title.toLowerCase().includes(filter.toLowerCase()) ||
						t.artistName?.toLowerCase().includes(filter.toLowerCase())
				)
			: tracks
	);

	onMount(async () => {
		tracks = await listTracks();
	});

	function clearFilter() {
		filter = '';
	}
</script>

<svelte:head>
	<title>Songs · {APP_DISPLAY_NAME}</title>
</svelte:head>

<div class="relative z-10 mb-3 w-full max-w-none">
	<label class="sr-only" for="library-song-filter">Filter songs</label>
	<input
		id="library-song-filter"
		type="text"
		class="input input-bordered h-11 w-full max-w-none cursor-text {filter ? 'pr-11' : ''}"
		placeholder="Filter songs"
		autocomplete="off"
		enterkeyhint="search"
		inputmode="search"
		autocapitalize="off"
		spellcheck="false"
		bind:value={filter}
	/>
	{#if filter}
		<button
			type="button"
			class="btn btn-ghost btn-square btn-sm absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
			aria-label="Clear filter"
			onclick={clearFilter}
		>
			<X class="h-4 w-4" aria-hidden="true" />
		</button>
	{/if}
</div>
<p class="mb-2 text-xs text-base-content/50">{filtered.length} songs</p>
{#each filtered as track, i (track.id)}
	<TrackListItem {track} index={i} tracks={filtered} />
{/each}
{#if !filtered.length}
	<p class="text-sm text-base-content/55">No songs yet. Import a folder in Settings.</p>
{/if}
