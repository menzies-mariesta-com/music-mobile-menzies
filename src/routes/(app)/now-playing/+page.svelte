<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import {
		player,
		currentTrack,
		playPause,
		next,
		prev,
		seek,
		toggleShuffle,
		cycleRepeat,
		setAbPoint,
		clearAbLoop,
		toggleFavorite,
		setRating,
		setRate
	} from '#lib/store/state/player';
	import { artworkUrl, artworkTick } from '#lib/tool/library/artwork';
	import { formatDuration } from '#lib/util/format';
	import { SEEK_END_HEADROOM_SEC } from '#lib/tool/player/engine';
	import { loadLyricsForTrack, parseLrc, activeLrcIndex } from '#lib/tool/player/lyrics';
	import { setSleepMinutes, setSleepEndOfTrack, clearSleepTimer } from '#lib/tool/player/sleep-timer';
	import { openCastPicker } from '#lib/tool/player/cast';
	import { pinTrack, unpinTrack } from '#lib/tool/player/pin';
	import { getSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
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
	import Shuffle from '@lucide/svelte/icons/shuffle';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Repeat1 from '@lucide/svelte/icons/repeat-1';
	import Heart from '@lucide/svelte/icons/heart';
	import ListMusic from '@lucide/svelte/icons/list-music';
	import Mic2 from '@lucide/svelte/icons/mic';
	import Moon from '@lucide/svelte/icons/moon';
	import Cast from '@lucide/svelte/icons/cast';
	import Download from '@lucide/svelte/icons/download';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';

	const track = $derived($currentTrack);
	const art = $derived(track ? artworkUrl(track.artworkKey, $artworkTick) : null);
	let showLyrics = $state(false);
	let lrcLines = $state<{ time: number; text: string }[]>([]);
	let plainLyrics = $state<string | null>(null);
	/** Local scrub so the position ticker cannot yank the thumb while dragging. */
	let scrubbing = $state(false);
	let scrubPos = $state(0);

	let artEl = $state<HTMLElement | null>(null);
	let headerEl = $state<HTMLElement | null>(null);
	let controlsEl = $state<HTMLElement | null>(null);
	/** Hide chrome until Flip starts so open morph has no flash of full layout. */
	let hideChrome = $state(
		browser && peekPendingMorph()?.direction === 'open'
	);

	onMount(() => {
		const morph = takePendingMorph();
		if (!morph || morph.direction !== 'open') {
			hideChrome = false;
			return () => killPlayerMorph();
		}

		void tick().then(() => {
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					if (!artEl) {
						hideChrome = false;
						return;
					}
					const chrome = [headerEl, controlsEl].filter((el): el is HTMLElement => el != null);
					runPlayerMorphFrom(morph, { art: artEl, chrome });
					hideChrome = false;
				});
			});
		});

		return () => killPlayerMorph();
	});

	async function closeNowPlaying(e: MouseEvent) {
		e.preventDefault();
		if (artEl) capturePlayerMorph('close', artEl);
		await goto('/home');
	}

	$effect(() => {
		const t = track;
		if (!t) {
			lrcLines = [];
			plainLyrics = null;
			return;
		}
		void (async () => {
			const s = await getSettings();
			const lyrics = await loadLyricsForTrack(t.id, t.relativePath, s.lyricsOnline);
			if (lyrics?.lrc) {
				lrcLines = parseLrc(lyrics.lrc);
				plainLyrics = null;
			} else {
				lrcLines = [];
				plainLyrics = lyrics?.plain ?? null;
			}
		})();
	});

	const displayPos = $derived(scrubbing ? scrubPos : $player.position);
	const lrcIdx = $derived(activeLrcIndex(lrcLines, displayPos));
	/** Prefer live engine duration; never let the range max exceed playable length. */
	const trackDuration = $derived(
		$player.duration > 0 ? $player.duration : track?.duration && track.duration > 0 ? track.duration : 0
	);
	const seekMax = $derived(
		trackDuration > 0 ? Math.max(trackDuration - SEEK_END_HEADROOM_SEC, 0.1) : 1
	);

	function readRangeValue(e: Event): number {
		return Number((e.currentTarget as HTMLInputElement).value);
	}

	function onSeekInput(e: Event) {
		scrubbing = true;
		scrubPos = Math.min(readRangeValue(e), seekMax);
	}

	function onSeekCommit(e: Event) {
		const v = Math.min(readRangeValue(e), seekMax);
		scrubPos = v;
		scrubbing = true;
		void (async () => {
			try {
				await seek(v);
			} finally {
				scrubbing = false;
			}
		})();
	}
</script>

<svelte:head>
	<title>{track?.title || 'Now playing'} · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if track}
	<div
		class="now-playing-root relative -mx-3 flex h-full min-h-0 flex-1 flex-col overflow-hidden px-3"
		style="padding-top: calc(var(--safe-top) + 0.5rem)"
	>
		{#if art}
			<div
				class="pointer-events-none absolute inset-0 -z-10 scale-110 opacity-40 blur-2xl"
				style="background-image:url({art});background-size:cover;background-position:center"
			></div>
		{/if}

		<div
			bind:this={headerEl}
			class="mb-1 flex shrink-0 items-center justify-between will-change-transform {hideChrome
				? 'invisible'
				: ''}"
		>
			<div class="tooltip tooltip-secondary" data-tip="Close">
				<a
					href="/home"
					class="btn btn-ghost btn-square btn-sm btn-secondary cursor-pointer"
					aria-label="Close"
					onclick={closeNowPlaying}
				>
					<ChevronDown class="h-6 w-6" />
				</a>
			</div>
			<span class="text-xs font-semibold uppercase tracking-widest text-base-content/50"
				>Now playing</span
			>
			<div class="tooltip tooltip-primary" data-tip="Queue">
				<a
					href="/queue"
					class="btn btn-ghost btn-square btn-sm btn-primary cursor-pointer"
					aria-label="Queue"
				>
					<ListMusic class="h-5 w-5" />
				</a>
			</div>
		</div>

		<!-- Portrait: ~50/50 art / controls. md+ / landscape phone: art left, controls right.
		     Header stays shrink-0 above; stage fills leftover height without page scroll. -->
		<div
			class="now-playing-stage flex min-h-0 w-full flex-col gap-2 md:flex-row md:items-stretch md:gap-6 {showLyrics
				? 'max-h-[48%] shrink-0 overflow-hidden'
				: 'flex-1'}"
		>
			<div
				class="now-playing-art-pane relative flex min-h-0 items-center justify-center md:w-[min(48%,28rem)] md:shrink-0 {showLyrics
					? 'h-auto max-h-[40%] shrink-0'
					: 'flex-1 md:flex-none'}"
			>
				<div
					bind:this={artEl}
					data-flip-id={PLAYER_ART_FLIP_ID}
					class="now-playing-art aspect-square overflow-hidden rounded-2xl bg-base-300 will-change-transform {showLyrics
						? 'h-auto max-h-full w-[min(100%,10rem,22dvh)] md:w-[min(100%,12rem,28dvh)]'
						: 'is-fill'}"
					style={art ? `background-image:url(${art});background-size:cover` : ''}
				></div>
			</div>

			<div
				bind:this={controlsEl}
				class="now-playing-controls-pane flex min-h-0 min-w-0 flex-col justify-evenly will-change-transform md:justify-center md:gap-3 {showLyrics
					? 'shrink-0 overflow-y-auto'
					: 'flex-1 overflow-y-auto'} {hideChrome ? 'invisible' : ''}"
			>
				<div class="shrink-0">
					<h1 class="truncate text-lg font-bold sm:text-xl md:text-2xl">{track.title}</h1>
					<p class="truncate text-sm text-base-content/65 sm:text-base">
						{track.artistName || 'Unknown artist'}
					</p>
					<p class="truncate text-xs text-base-content/45 sm:text-sm">{track.albumName}</p>
				</div>

				<div class="w-full shrink-0">
					<input
						type="range"
						class="now-playing-seek range range-primary range-xs mb-0.5 w-full max-w-none cursor-pointer"
						min="0"
						max={seekMax}
						step="0.1"
						value={displayPos}
						oninput={onSeekInput}
						onchange={onSeekCommit}
					/>
					<div class="mb-1 flex w-full justify-between text-xs text-base-content/50">
						<span>{formatDuration(displayPos)}</span>
						<span>{formatDuration(trackDuration || track.duration)}</span>
					</div>
				</div>

				<div class="flex shrink-0 items-center justify-center gap-1.5 sm:gap-3 md:justify-start">
					<div class="tooltip tooltip-primary" data-tip="Shuffle">
						<button
							type="button"
							class="btn btn-ghost btn-square cursor-pointer {$player.shuffle
								? 'text-primary'
								: ''}"
							aria-label="Shuffle"
							onclick={() => toggleShuffle()}
						>
							<Shuffle class="h-5 w-5" />
						</button>
					</div>
					<div class="tooltip tooltip-primary" data-tip="Previous">
						<button
							type="button"
							class="btn btn-ghost btn-square cursor-pointer"
							aria-label="Previous"
							onclick={() => void prev()}
						>
							<SkipBack class="h-7 w-7" />
						</button>
					</div>
					<button
						type="button"
						class="btn btn-primary btn-circle h-12 w-12 cursor-pointer ripple sm:h-14 sm:w-14 md:h-16 md:w-16"
						aria-label={$player.playing ? 'Pause' : 'Play'}
						onclick={() => void playPause()}
					>
						{#if $player.playing}
							<Pause class="h-7 w-7 sm:h-8 sm:w-8" />
						{:else}
							<Play class="h-7 w-7 sm:h-8 sm:w-8" />
						{/if}
					</button>
					<div class="tooltip tooltip-primary" data-tip="Next">
						<button
							type="button"
							class="btn btn-ghost btn-square cursor-pointer"
							aria-label="Next"
							onclick={() => void next()}
						>
							<SkipForward class="h-7 w-7" />
						</button>
					</div>
					<div class="tooltip tooltip-primary" data-tip="Repeat">
						<button
							type="button"
							class="btn btn-ghost btn-square cursor-pointer {$player.repeat !== 'off'
								? 'text-primary'
								: ''}"
							aria-label="Repeat"
							onclick={() => cycleRepeat()}
						>
							{#if $player.repeat === 'one'}
								<Repeat1 class="h-5 w-5" />
							{:else}
								<Repeat class="h-5 w-5" />
							{/if}
						</button>
					</div>
				</div>

				<div class="flex shrink-0 flex-wrap justify-center gap-1 sm:gap-2 md:justify-start">
					<div class="tooltip tooltip-primary" data-tip="Favorite">
						<button
							type="button"
							class="btn btn-ghost btn-square btn-sm cursor-pointer"
							aria-label="Favorite"
							onclick={() => void toggleFavorite(track.id)}
						>
							<Heart class="h-5 w-5 {track.favorite ? 'fill-primary text-primary' : ''}" />
						</button>
					</div>
					<div class="tooltip tooltip-secondary" data-tip="Lyrics">
						<button
							type="button"
							class="btn btn-ghost btn-square btn-sm btn-secondary cursor-pointer"
							aria-label="Lyrics"
							onclick={() => (showLyrics = !showLyrics)}
						>
							<Mic2 class="h-5 w-5" />
						</button>
					</div>
					<div class="tooltip tooltip-secondary" data-tip="Sleep timer">
						<details class="dropdown dropdown-top dropdown-end">
							<summary
								class="btn btn-ghost btn-square btn-sm btn-secondary cursor-pointer"
								aria-label="Sleep timer"
							>
								<Moon class="h-5 w-5" />
							</summary>
							<ul class="menu dropdown-content z-50 w-44 rounded-box bg-base-100 p-2 shadow">
								<li>
									<button
										type="button"
										class="cursor-pointer"
										onclick={() => setSleepMinutes(15)}>15 min</button
									>
								</li>
								<li>
									<button
										type="button"
										class="cursor-pointer"
										onclick={() => setSleepMinutes(30)}>30 min</button
									>
								</li>
								<li>
									<button
										type="button"
										class="cursor-pointer"
										onclick={() => setSleepMinutes(60)}>60 min</button
									>
								</li>
								<li>
									<button
										type="button"
										class="cursor-pointer"
										onclick={() => setSleepEndOfTrack()}>End of track</button
									>
								</li>
								<li>
									<button
										type="button"
										class="cursor-pointer"
										onclick={() => clearSleepTimer()}>Off</button
									>
								</li>
							</ul>
						</details>
					</div>
					<div class="tooltip tooltip-accent" data-tip="Cast">
						<button
							type="button"
							class="btn btn-ghost btn-square btn-sm btn-accent cursor-pointer"
							aria-label="Cast"
							onclick={() => void openCastPicker()}
						>
							<Cast class="h-5 w-5" />
						</button>
					</div>
					<div class="tooltip tooltip-info" data-tip={track.pinned ? 'Unpin' : 'Pin offline'}>
						<button
							type="button"
							class="btn btn-ghost btn-square btn-sm btn-info cursor-pointer"
							aria-label={track.pinned ? 'Unpin' : 'Pin offline'}
							onclick={() => void (track.pinned ? unpinTrack(track.id) : pinTrack(track.id))}
						>
							<Download class="h-5 w-5" />
						</button>
					</div>
				</div>

				<div class="flex shrink-0 items-center justify-between gap-2 text-sm">
					<label class="flex items-center gap-2">
						<span class="text-base-content/60">Speed</span>
						<select
							class="select select-bordered select-xs cursor-pointer"
							value={String($player.rate)}
							onchange={(e) => void setRate(Number((e.currentTarget as HTMLSelectElement).value))}
						>
							{#each [0.5, 0.75, 1, 1.25, 1.5, 2] as r (r)}
								<option value={String(r)}>{r}x</option>
							{/each}
						</select>
					</label>
					<label class="flex items-center gap-2">
						<span class="text-base-content/60">Rating</span>
						<select
							class="select select-bordered select-xs cursor-pointer"
							value={String(track.rating)}
							onchange={(e) =>
								void setRating(track.id, Number((e.currentTarget as HTMLSelectElement).value))}
						>
							{#each [0, 1, 2, 3, 4, 5] as r (r)}
								<option value={String(r)}>{r}</option>
							{/each}
						</select>
					</label>
				</div>

				<div class="flex shrink-0 flex-wrap gap-2">
					<button
						type="button"
						class="btn btn-outline btn-xs cursor-pointer"
						onclick={() => setAbPoint('a')}>A = {formatDuration($player.abLoop.a)}</button
					>
					<button
						type="button"
						class="btn btn-outline btn-xs cursor-pointer"
						onclick={() => setAbPoint('b')}>B = {formatDuration($player.abLoop.b)}</button
					>
					<button
						type="button"
						class="btn btn-ghost btn-xs cursor-pointer"
						onclick={() => clearAbLoop()}>Clear A-B</button
					>
				</div>
			</div>
		</div>

		{#if showLyrics}
			<div class="wash-panel mt-1 min-h-0 flex-1 overflow-y-auto p-3">
				{#if lrcLines.length}
					{#each lrcLines as line, i (`${line.time}-${i}`)}
						<p
							class="py-1 transition {i === lrcIdx
								? 'scale-105 font-bold text-primary'
								: 'text-base-content/50'}"
						>
							{line.text}
						</p>
					{/each}
				{:else if plainLyrics}
					<pre class="whitespace-pre-wrap text-sm">{plainLyrics}</pre>
				{:else}
					<p class="text-sm text-base-content/55">No lyrics found.</p>
				{/if}
			</div>
		{/if}
	</div>
{:else}
	<AppPage>
		{#snippet bar()}
			<AppBar title="Now playing" />
		{/snippet}
		<p class="p-8 text-center text-base-content/55">Nothing playing. Pick a song from your library.</p>
		<a href="/library/songs" class="btn btn-primary mx-auto flex w-fit cursor-pointer">Browse songs</a>
	</AppPage>
{/if}
