<script lang="ts">
	import { onMount } from 'svelte';
	import { listArtists } from '#lib/tool/db/repository';
	import type { ArtistRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let artists = $state<ArtistRow[]>([]);
	onMount(async () => {
		artists = await listArtists();
	});
</script>

<svelte:head>
	<title>Artists · {APP_DISPLAY_NAME}</title>
</svelte:head>

<ul class="divide-y divide-ink-border/30">
	{#each artists as artist}
		<li>
			<a
				class="flex cursor-pointer items-center gap-3 py-3 hover:bg-primary/15"
				href="/artist/{encodeURIComponent(artist.name)}"
			>
				<div class="flex h-10 w-10 items-center justify-center rounded-full bg-base-300 text-sm font-bold">
					{artist.name.slice(0, 1).toUpperCase()}
				</div>
				<span class="font-medium">{artist.name}</span>
			</a>
		</li>
	{/each}
</ul>
{#if !artists.length}
	<p class="text-sm text-base-content/55">No artists yet.</p>
{/if}
