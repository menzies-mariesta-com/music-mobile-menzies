<script lang="ts">
	import { onMount } from 'svelte';
	import { listYears, listTracks } from '#lib/tool/db/repository';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let years = $state<{ year: number; count: number }[]>([]);
	let selected = $state<number | null>(null);
	let tracks = $state<TrackRow[]>([]);

	onMount(async () => {
		years = await listYears();
		const onPop = () => {
			selected = null;
			tracks = [];
		};
		window.addEventListener('popstate', onPop);
		return () => window.removeEventListener('popstate', onPop);
	});

	async function openYear(y: number) {
		selected = y;
		history.pushState({ libraryDrill: 'year', value: y }, '');
		const all = await listTracks();
		tracks = all.filter((t) => t.year === y);
	}
</script>

<svelte:head>
	<title>Years · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if selected != null}
	<h2 class="mb-2 font-bold">{selected}</h2>
	{#each tracks as track, i}
		<TrackListItem {track} index={i} tracks={tracks} />
	{/each}
{:else}
	<ul class="space-y-1">
		{#each years as y}
			<li>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-3 hover:bg-primary/20"
					onclick={() => void openYear(y.year)}
				>
					<span class="font-medium">{y.year}</span>
					<span class="badge badge-soft">{y.count}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if !years.length}
		<p class="text-sm text-base-content/55">No year tags yet.</p>
	{/if}
{/if}
