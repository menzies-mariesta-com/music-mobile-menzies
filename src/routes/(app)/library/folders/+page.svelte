<script lang="ts">
	import { onMount } from 'svelte';
	import { folderTree, listTracks } from '#lib/tool/db/repository';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let folders = $state<{ path: string; count: number }[]>([]);
	let selected = $state<string | null>(null);
	let tracks = $state<TrackRow[]>([]);

	onMount(async () => {
		folders = await folderTree();
		const onPop = () => {
			selected = null;
			tracks = [];
		};
		window.addEventListener('popstate', onPop);
		return () => window.removeEventListener('popstate', onPop);
	});

	async function openFolder(path: string) {
		selected = path;
		history.pushState({ libraryDrill: 'folder', value: path }, '');
		const all = await listTracks();
		tracks = all.filter((t) => {
			const parts = t.relativePath.split('/');
			const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
			return dir === path;
		});
	}
</script>

<svelte:head>
	<title>Folders · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if selected}
	<h2 class="mb-2 truncate font-bold">{selected}</h2>
	{#each tracks as track, i}
		<TrackListItem {track} index={i} tracks={tracks} />
	{/each}
{:else}
	<ul class="space-y-1">
		{#each folders as f}
			<li>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-3 text-left hover:bg-primary/20"
					onclick={() => void openFolder(f.path)}
				>
					<span class="truncate font-medium">{f.path}</span>
					<span class="badge badge-soft shrink-0">{f.count}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if !folders.length}
		<p class="text-sm text-base-content/55">No folders yet.</p>
	{/if}
{/if}
