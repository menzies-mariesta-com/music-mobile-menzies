<script lang="ts">
	import { onMount } from 'svelte';
	import { listGenres, listTracks } from '#lib/tool/db/repository';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let genres = $state<{ genre: string; count: number }[]>([]);
	let selected = $state<string | null>(null);
	let tracks = $state<TrackRow[]>([]);

	onMount(async () => {
		genres = await listGenres();
		const onPop = () => {
			selected = null;
			tracks = [];
		};
		window.addEventListener('popstate', onPop);
		return () => window.removeEventListener('popstate', onPop);
	});

	async function openGenre(g: string) {
		selected = g;
		history.pushState({ libraryDrill: 'genre', value: g }, '');
		const all = await listTracks();
		tracks = all.filter((t) => (t.genre?.trim() || 'Unknown') === g);
	}
</script>

<svelte:head>
	<title>Genres · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if selected}
	<h2 class="mb-2 font-bold">{selected}</h2>
	{#each tracks as track, i}
		<TrackListItem {track} index={i} tracks={tracks} />
	{/each}
{:else}
	<ul class="space-y-1">
		{#each genres as g}
			<li>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-3 hover:bg-primary/20"
					onclick={() => void openGenre(g.genre)}
				>
					<span class="font-medium">{g.genre}</span>
					<span class="badge badge-soft">{g.count}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if !genres.length}
		<p class="text-sm text-base-content/55">No genres yet.</p>
	{/if}
{/if}
