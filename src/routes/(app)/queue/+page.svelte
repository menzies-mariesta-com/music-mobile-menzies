<script lang="ts">
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import {
		player,
		clearQueue,
		reorderQueue,
		removeFromQueue
	} from '#lib/store/state/player';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import { formatShortDate } from '#lib/util/format';
	import { listHistory, getTrack } from '#lib/tool/db/repository';
	import type { TrackRow } from '#lib/tool/db/types';
	import { onMount } from 'svelte';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import AudioLines from '@lucide/svelte/icons/audio-lines';
	import ListMinus from '@lucide/svelte/icons/list-minus';

	let historyTracks = $state<{ track: TrackRow; playedAt: string }[]>([]);

	onMount(async () => {
		const hist = await listHistory(30);
		const rows = [];
		for (const h of hist) {
			const t = await getTrack(h.trackId);
			if (t) rows.push({ track: t, playedAt: h.playedAt });
		}
		historyTracks = rows;
	});

	function move(from: number, dir: -1 | 1) {
		const to = from + dir;
		if (to < 0 || to >= $player.queue.length) return;
		reorderQueue(from, to);
	}
</script>

<svelte:head>
	<title>Queue · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Queue" subtitle={$player.queue.length ? `${$player.queue.length} in queue` : 'Nothing queued'}>
			{#if $player.queue.length}
				<button
					type="button"
					class="btn btn-ghost btn-sm btn-error cursor-pointer"
					onclick={() => clearQueue()}
				>
					Clear
				</button>
			{/if}
		</AppBar>
	{/snippet}

	{#if $player.queue.length}
	<ul class="flex flex-col gap-0.5" aria-label="Play queue">
		{#each $player.queue as track, i (track.id + '-' + i)}
			{@const isCurrent = $player.currentIndex === i}
			<li
				class="flex items-center gap-0.5 rounded-xl {isCurrent ? 'bg-primary/20' : ''}"
			>
				<div class="flex shrink-0 flex-col">
					<div class="tooltip tooltip-secondary tooltip-right" data-tip="Move up">
						<button
							type="button"
							class="btn btn-ghost btn-square btn-xs btn-secondary cursor-pointer disabled:cursor-not-allowed"
							aria-label="Move up"
							disabled={i === 0}
							onclick={() => move(i, -1)}
						>
							<ChevronUp class="h-4 w-4" aria-hidden="true" />
						</button>
					</div>
					<div class="tooltip tooltip-secondary tooltip-right" data-tip="Move down">
						<button
							type="button"
							class="btn btn-ghost btn-square btn-xs btn-secondary cursor-pointer disabled:cursor-not-allowed"
							aria-label="Move down"
							disabled={i === $player.queue.length - 1}
							onclick={() => move(i, 1)}
						>
							<ChevronDown class="h-4 w-4" aria-hidden="true" />
						</button>
					</div>
				</div>
				{#if isCurrent}
					<span
						class="w-5 shrink-0 text-primary"
						aria-label={$player.playing ? 'Now playing' : 'Paused here'}
					>
						<AudioLines class="mx-auto h-4 w-4" aria-hidden="true" />
					</span>
				{:else}
					<span class="w-5 shrink-0" aria-hidden="true"></span>
				{/if}
				<div class="min-w-0 flex-1">
					<TrackListItem {track} index={i} tracks={$player.queue} />
				</div>
				<div class="tooltip tooltip-error tooltip-left" data-tip="Remove">
					<button
						type="button"
						class="btn btn-ghost btn-square btn-xs btn-error cursor-pointer"
						aria-label="Remove from queue"
						onclick={() => void removeFromQueue(i)}
					>
						<ListMinus class="h-4 w-4" aria-hidden="true" />
					</button>
				</div>
			</li>
		{/each}
	</ul>
{:else}
	<div class="wash-panel mb-4 p-4">
		<p class="text-sm text-base-content/70">
			Your play queue is empty. Play a song from Home or Library and upcoming tracks will show
			up here.
		</p>
		<a href="/home" class="btn btn-primary btn-sm mt-3 cursor-pointer">Back to Home</a>
	</div>
{/if}

<h2 class="mb-2 mt-6 text-lg font-bold">History</h2>
{#each historyTracks as row, i (`${row.track.id}-${row.playedAt}`)}
	<div>
		<p class="px-2 text-[10px] text-base-content/45">{formatShortDate(row.playedAt)}</p>
		<TrackListItem
			track={row.track}
			index={i}
			tracks={historyTracks.map((h) => h.track)}
		/>
	</div>
{/each}
{#if !historyTracks.length}
	<p class="text-sm text-base-content/55">No play history yet.</p>
{/if}
</AppPage>
