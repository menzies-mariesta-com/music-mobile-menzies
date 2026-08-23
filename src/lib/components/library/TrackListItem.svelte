<script lang="ts">
	import type { TrackRow } from '#lib/tool/db/types';
	import { formatDuration } from '#lib/util/format';
	import { artworkUrl, artworkTick } from '#lib/tool/library/artwork';
	import { playTracks, addNext, addToQueue } from '#lib/store/state/player';
	import Heart from '@lucide/svelte/icons/heart';
	import ListPlus from '@lucide/svelte/icons/list-plus';
	import ListEnd from '@lucide/svelte/icons/list-end';

	let {
		track,
		index = 0,
		tracks = [] as TrackRow[],
		showArtist = true
	}: {
		track: TrackRow;
		index?: number;
		tracks?: TrackRow[];
		showArtist?: boolean;
	} = $props();

	const art = $derived(artworkUrl(track.artworkKey, $artworkTick));

	/** Primary row action: queue context and start playback immediately (Spotify-like). */
	function play() {
		const list = tracks.length ? tracks : [track];
		const byId = list.findIndex((t) => t.id === track.id);
		const i = byId >= 0 ? byId : tracks.length ? index : 0;
		void playTracks(list, i);
	}
</script>

<div
	class="group flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-primary/20"
	role="button"
	tabindex="0"
	onclick={play}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			play();
		}
	}}
>
	<span class="w-6 text-center text-xs text-base-content/50">{index + 1}</span>
	<div
		class="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-base-300"
		style={art ? `background-image:url(${art});background-size:cover` : ''}
	></div>
	<div class="min-w-0 flex-1">
		<p class="truncate font-medium">{track.title}</p>
		{#if showArtist}
			<p class="truncate text-sm text-base-content/60">
				{track.artistName || 'Unknown'}{#if track.albumName}
					· {track.albumName}{/if}
			</p>
		{/if}
	</div>
	{#if track.favorite}
		<Heart class="h-4 w-4 shrink-0 fill-primary text-primary" aria-label="Favorite" />
	{/if}
	<span class="text-xs text-base-content/50">{formatDuration(track.duration)}</span>
	<div class="flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
		<div class="tooltip tooltip-primary tooltip-left" data-tip="Play next">
			<button
				type="button"
				class="btn btn-ghost btn-square btn-xs btn-primary cursor-pointer"
				aria-label="Play next"
				onclick={(e) => {
					e.stopPropagation();
					addNext(track);
				}}
			>
				<ListPlus class="h-4 w-4" />
			</button>
		</div>
		<div class="tooltip tooltip-secondary tooltip-left" data-tip="Add to queue">
			<button
				type="button"
				class="btn btn-ghost btn-square btn-xs btn-secondary cursor-pointer"
				aria-label="Add to queue"
				onclick={(e) => {
					e.stopPropagation();
					addToQueue(track);
				}}
			>
				<ListEnd class="h-4 w-4" />
			</button>
		</div>
	</div>
</div>
