<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { player, playPause, currentTrack, next, prev } from '#lib/store/state/player';
	import { artworkUrl, artworkTick } from '#lib/tool/library/artwork';
	import { formatDuration } from '#lib/util/format';
	import {
		PLAYER_ART_FLIP_ID,
		capturePlayerMorph,
		takePendingMorph,
		peekPendingMorph,
		runPlayerMorphFrom,
		killPlayerMorph
	} from '#lib/tool/player/player-morph';
	import { browser } from '$app/environment';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import SkipBack from '@lucide/svelte/icons/skip-back';
	import SkipForward from '@lucide/svelte/icons/skip-forward';

	const track = $derived($currentTrack);
	const art = $derived(track ? artworkUrl(track.artworkKey, $artworkTick) : null);

	let artEl = $state<HTMLElement | null>(null);
	let metaEl = $state<HTMLElement | null>(null);
	let actionsEl = $state<HTMLElement | null>(null);
	let hideChrome = $state(browser && peekPendingMorph()?.direction === 'close');

	onMount(() => {
		const morph = takePendingMorph();
		if (!morph || morph.direction !== 'close') {
			hideChrome = false;
			return;
		}

		void tick().then(() => {
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					if (!artEl) {
						hideChrome = false;
						return;
					}
					const chrome = [metaEl, actionsEl].filter((el): el is HTMLElement => el != null);
					runPlayerMorphFrom(morph, { art: artEl, chrome });
					hideChrome = false;
				});
			});
		});

		return () => killPlayerMorph();
	});

	async function openNowPlaying(e: MouseEvent) {
		e.preventDefault();
		if (artEl) capturePlayerMorph('open', artEl);
		await goto('/now-playing');
	}
</script>

{#if track}
	<a
		href="/now-playing"
		class="block w-full cursor-pointer px-2 pb-1.5 pt-1"
		onclick={openNowPlaying}
	>
		<div
			class="wash-panel flex items-center gap-3 border border-ink-border/50 bg-base-100/95 px-3 py-2 shadow-lg"
		>
			<div
				bind:this={artEl}
				data-flip-id={PLAYER_ART_FLIP_ID}
				class="mini-player-art h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-base-300 will-change-transform"
				style={art ? `background-image:url(${art});background-size:cover` : ''}
			></div>
			<div
				bind:this={metaEl}
				class="min-w-0 flex-1 will-change-transform {hideChrome ? 'invisible' : ''}"
			>
				<p class="truncate text-sm font-semibold">{track.title}</p>
				<p class="truncate text-xs text-base-content/60">
					{track.artistName || 'Unknown artist'} · {formatDuration($player.position)}
				</p>
			</div>
			<div
				bind:this={actionsEl}
				class="flex shrink-0 items-center gap-0.5 will-change-transform sm:gap-1 {hideChrome
					? 'invisible'
					: ''}"
			>
				<div class="tooltip tooltip-primary tooltip-left" data-tip="Previous">
					<button
						type="button"
						class="btn btn-ghost btn-square btn-sm btn-primary cursor-pointer"
						aria-label="Previous"
						onclick={(e) => {
							e.preventDefault();
							e.stopPropagation();
							void prev();
						}}
					>
						<SkipBack class="h-5 w-5" />
					</button>
				</div>
				<div class="tooltip tooltip-primary tooltip-left" data-tip={$player.playing ? 'Pause' : 'Play'}>
					<button
						type="button"
						class="btn btn-ghost btn-square btn-sm btn-primary cursor-pointer"
						aria-label={$player.playing ? 'Pause' : 'Play'}
						onclick={(e) => {
							e.preventDefault();
							e.stopPropagation();
							void playPause();
						}}
					>
						{#if $player.playing}
							<Pause class="h-5 w-5" />
						{:else}
							<Play class="h-5 w-5" />
						{/if}
					</button>
				</div>
				<div class="tooltip tooltip-primary tooltip-left" data-tip="Next">
					<button
						type="button"
						class="btn btn-ghost btn-square btn-sm btn-primary cursor-pointer"
						aria-label="Next"
						onclick={(e) => {
							e.preventDefault();
							e.stopPropagation();
							void next();
						}}
					>
						<SkipForward class="h-5 w-5" />
					</button>
				</div>
			</div>
		</div>
	</a>
{/if}
