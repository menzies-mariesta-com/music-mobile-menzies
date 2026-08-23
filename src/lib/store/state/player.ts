import { writable, get, derived } from 'svelte/store';
import type { TrackRow } from '#lib/tool/db/types';
import {
	createAudioEngine,
	trackToMeta,
	clampSeekSeconds,
	type AudioEngine
} from '#lib/tool/player/engine';
import { recordPlay, saveQueueSnapshot, setTrackStats } from '#lib/tool/db/repository';
import { refreshPlayStats } from '#lib/store/state/play-stats';
import { ensureNotificationArtwork } from '#lib/tool/player/notification-artwork';
import { maybeScrobble } from '#lib/tool/player/scrobble';
import { clearSleepTimer, getSleepState } from '#lib/tool/player/sleep-timer';
import {
	ensureNativePlayable,
	prefetchNativePlayable
} from '#lib/tool/player/playable-uri';

export type RepeatMode = 'off' | 'one' | 'all';

export type AbLoop = { a: number | null; b: number | null };

export type PlayerState = {
	queue: TrackRow[];
	currentIndex: number;
	playing: boolean;
	shuffle: boolean;
	repeat: RepeatMode;
	abLoop: AbLoop;
	position: number;
	duration: number;
	rate: number;
	crossfadeMs: number;
	gapless: boolean;
	eqPreset: string;
	eqBands: number[];
	sleepEndsAt: number | null;
};

const initial: PlayerState = {
	queue: [],
	currentIndex: -1,
	playing: false,
	shuffle: false,
	repeat: 'off',
	abLoop: { a: null, b: null },
	position: 0,
	duration: 0,
	rate: 1,
	crossfadeMs: 0,
	gapless: true,
	eqPreset: 'flat',
	eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
	sleepEndsAt: null
};

export const player = writable<PlayerState>(initial);

/** Bottom-right playback errors (load/play failures). */
export const playerError = writable<string | null>(null);

export const currentTrack = derived(player, ($p) =>
	$p.currentIndex >= 0 ? $p.queue[$p.currentIndex] ?? null : null
);

function formatPlayerErr(err: unknown, fallback: string): string {
	if (err instanceof Error && err.message) return err.message;
	if (typeof err === 'string' && err.trim()) return err;
	if (err && typeof err === 'object' && 'message' in err) {
		const m = (err as { message?: unknown }).message;
		if (typeof m === 'string' && m.trim()) return m;
	}
	return fallback;
}

function isAbortError(err: unknown): boolean {
	return (
		(err instanceof Error && err.name === 'AbortError') ||
		(typeof err === 'object' &&
			err !== null &&
			'name' in err &&
			(err as { name?: string }).name === 'AbortError')
	);
}

function reportPlayerError(err: unknown, fallback: string) {
	const msg = formatPlayerErr(err, fallback);
	console.error(`[menzies-player] ${msg}`);
	playerError.set(msg);
}

function nowMs(): number {
	return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

let engine: AudioEngine | null = null;
let shuffleOrder: number[] = [];
let listenedForScrobble = false;
/** Monotonic token so overlapping loadCurrent only the latest plays. */
let loadEpoch = 0;
/** Serializes Capgo unload/preload/play only (prepare runs outside). */
let engineGate: Promise<void> = Promise.resolve();
/** Resume awaits the latest load attempt. */
let loadChain: Promise<void> = Promise.resolve();
let loadAbort: AbortController | null = null;
/** Dedupes play history for a single successful loadCurrent play start. */
let lastRecordedPlayKey: string | null = null;

async function recordPlayStarted(track: TrackRow, epoch: number, durationHeard?: number) {
	const key = `${epoch}:${track.id}`;
	if (lastRecordedPlayKey === key) return;
	lastRecordedPlayKey = key;
	try {
		await recordPlay(track.id, durationHeard);
		const playedAt = new Date().toISOString();
		player.update((p) => ({
			...p,
			queue: p.queue.map((x) =>
				x.id === track.id
					? { ...x, playCount: x.playCount + 1, lastPlayedAt: playedAt }
					: x
			)
		}));
		await refreshPlayStats();
	} catch (err) {
		console.warn('[menzies-player] recordPlay failed', err);
		lastRecordedPlayKey = null;
	}
}

function eng(): AudioEngine {
	if (!engine) {
		engine = createAudioEngine();
		engine.setEndedHandler(() => void onEnded());
		if ('setTimeHandler' in engine) {
			engine.setTimeHandler((position, duration) => {
				player.update((s) => {
					const ab = s.abLoop;
					if (ab.a != null && ab.b != null && position >= ab.b) {
						void engine?.seek(ab.a);
						return { ...s, position: ab.a, duration };
					}
					return { ...s, position, duration };
				});
			});
		}
	}
	return engine;
}

function engineReady(): boolean {
	const e = eng();
	return typeof e.isReady === 'function' ? e.isReady() : true;
}

async function persistQueue() {
	const s = get(player);
	await saveQueueSnapshot({
		trackIds: s.queue.map((t) => t.id),
		currentIndex: s.currentIndex,
		updatedAt: new Date().toISOString()
	});
}

function persistQueueBg() {
	void persistQueue().catch((err) => {
		console.warn('[menzies-player] persistQueue failed', err);
	});
}

function scheduleNotificationArt(track: TrackRow, epoch: number) {
	void ensureNotificationArtwork(track.artworkKey)
		.then((art) => {
			if (!art || epoch !== loadEpoch) return;
			const e = eng();
			if ('setMetadata' in e) {
				e.setMetadata(trackToMeta(track, art));
			}
			console.info('[menzies-player] notification artwork applied after play start');
		})
		.catch(() => {
			/* art is optional for audible start */
		});
}

function peekNextTrack(): TrackRow | null {
	const s = get(player);
	if (!s.queue.length || s.currentIndex < 0) return null;
	let nextIndex = s.currentIndex + 1;
	if (s.shuffle && shuffleOrder.length) {
		const pos = shuffleOrder.indexOf(s.currentIndex);
		nextIndex = shuffleOrder[(pos + 1) % shuffleOrder.length];
	}
	if (nextIndex >= s.queue.length) {
		if (s.repeat === 'all') nextIndex = 0;
		else return null;
	}
	if (nextIndex === s.currentIndex) return null;
	return s.queue[nextIndex] ?? null;
}

function prefetchUpcoming(epoch: number) {
	if (epoch !== loadEpoch) return;
	const next = peekNextTrack();
	if (!next) return;
	prefetchNativePlayable(next);
	const e = eng();
	if ('prefetchTrack' in e && typeof e.prefetchTrack === 'function') {
		e.prefetchTrack(next);
	}
}

async function loadCurrent(autoplay: boolean) {
	const epoch = ++loadEpoch;
	const t0 = nowMs();
	loadAbort?.abort();
	const ac = new AbortController();
	loadAbort = ac;

	const s = get(player);
	const track = s.queue[s.currentIndex];
	if (!track) return;

	listenedForScrobble = false;
	playerError.set(null);

	// Prepare starts immediately (not behind prior Capgo teardown).
	const preparePromise = ensureNativePlayable(track, { signal: ac.signal });

	// Never block first audio byte on notification art.
	scheduleNotificationArt(track, epoch);

	console.info(
		'[menzies-player] loadCurrent ' +
			JSON.stringify({
				title: track.title,
				uri: track.uri,
				relativePath: track.relativePath,
				autoplay,
				epoch
			})
	);

	const work = (async () => {
		let releaseGate = () => {};
		const myGate = new Promise<void>((resolve) => {
			releaseGate = resolve;
		});
		const prevGate = engineGate;
		engineGate = myGate;

		try {
			const prepared = await preparePromise.catch((err) => {
				if (isAbortError(err) || ac.signal.aborted || epoch !== loadEpoch) return null;
				throw err;
			});

			await prevGate;

			if (epoch !== loadEpoch || ac.signal.aborted) {
				console.info('[menzies-player] load skipped (superseded)', { epoch, loadEpoch });
				return;
			}

			const preparedMs = Math.round(nowMs() - t0);
			await eng().load(track, trackToMeta(track, null), {
				prepared: prepared ?? undefined,
				signal: ac.signal
			});
			if (epoch !== loadEpoch || ac.signal.aborted) {
				console.info('[menzies-player] load superseded after engine.load', {
					epoch,
					loadEpoch
				});
				return;
			}
			await eng().setRate(get(player).rate);
			player.update((p) => ({
				...p,
				duration: eng().getDuration() || track.duration || 0,
				position: 0
			}));
			if (autoplay) {
				await eng().play();
				if (epoch !== loadEpoch || ac.signal.aborted) return;
				player.update((p) => ({ ...p, playing: true }));
				const ttfa = Math.round(nowMs() - t0);
				console.info(
					`[menzies-player] ttfa ${ttfa}ms prepare_ms=${preparedMs} ` +
						JSON.stringify({ title: track.title, epoch })
				);
				console.info('[menzies-player] playing', track.title);
				void recordPlayStarted(track, epoch);
				prefetchUpcoming(epoch);
			}
		} catch (err) {
			if (isAbortError(err) || epoch !== loadEpoch || ac.signal.aborted) return;
			reportPlayerError(err, `Could not play "${track.title}".`);
			player.update((p) => ({ ...p, playing: false }));
		} finally {
			releaseGate();
		}
	})();

	loadChain = work.catch(() => {});
	await work;
}

async function onEnded() {
	const sleep = getSleepState();
	if (sleep.mode === 'end-of-track') {
		await pause();
		clearSleepTimer();
		player.update((p) => ({ ...p, sleepEndsAt: null }));
		return;
	}
	const s = get(player);
	const track = s.queue[s.currentIndex];
	if (track) {
		// Play count / history already recorded when playback started successfully.
		await maybeScrobble(track, s.position, s.duration);
	}
	if (s.repeat === 'one') {
		await eng().seek(0);
		await eng().play();
		// Repeat-one restarts without loadCurrent; count another play.
		if (track) {
			lastRecordedPlayKey = null;
			void recordPlayStarted(track, loadEpoch, s.duration);
		}
		return;
	}
	await next(true);
}

export async function playTracks(tracks: TrackRow[], startIndex = 0) {
	const safeIndex =
		tracks.length === 0
			? -1
			: Math.max(0, Math.min(startIndex, tracks.length - 1));
	if (safeIndex < 0) return;

	const t0 = nowMs();
	// Optimistic playing so list tap feels instant; loadCurrent clears it on failure.
	player.update((p) => ({
		...p,
		queue: tracks.slice(),
		currentIndex: safeIndex,
		playing: true,
		position: 0
	}));
	rebuildShuffle();
	persistQueueBg();
	await loadCurrent(true);
	console.info(`[menzies-player] switch_ms ${Math.round(nowMs() - t0)} (playTracks)`);
}

export async function playPause() {
	const s = get(player);
	if (s.currentIndex < 0 && s.queue.length) {
		await loadCurrent(true);
		return;
	}
	if (s.playing) await pause();
	else await resume();
}

export async function resume() {
	try {
		// Double-tap / mini-player while SAF copy is still running: wait, don't play null backend.
		const pending = loadChain;
		console.info('[menzies-player] resume awaits load chain');
		await pending;
		if (get(player).playing && engineReady()) return;
		if (!engineReady()) {
			console.info('[menzies-player] resume: engine not ready, reloading');
			await loadCurrent(true);
			return;
		}
		await eng().play();
		player.update((p) => ({ ...p, playing: true }));
		const cur = get(player);
		const track = cur.currentIndex >= 0 ? cur.queue[cur.currentIndex] : null;
		if (track) void recordPlayStarted(track, loadEpoch);
	} catch (err) {
		reportPlayerError(err, 'Could not resume playback.');
		player.update((p) => ({ ...p, playing: false }));
	}
}

export async function pause() {
	try {
		await eng().pause();
	} catch (err) {
		console.warn('[menzies-player] pause', err);
	}
	player.update((p) => ({ ...p, playing: false }));
}

export async function seek(seconds: number) {
	try {
		const s = get(player);
		const dur = s.duration > 0 ? s.duration : eng().getDuration() || 0;
		const target = clampSeekSeconds(seconds, dur);
		await eng().seek(target);
		player.update((p) => ({ ...p, position: target }));
	} catch (err) {
		console.error('[menzies-player] seek failed', err);
		reportPlayerError(err, 'Could not seek.');
	}
}

export async function setRate(rate: number) {
	await eng().setRate(rate);
	player.update((p) => ({ ...p, rate }));
}

export async function next(fromEnded = false) {
	const s = get(player);
	if (!s.queue.length) return;
	let nextIndex = s.currentIndex + 1;
	if (s.shuffle && shuffleOrder.length) {
		const pos = shuffleOrder.indexOf(s.currentIndex);
		nextIndex = shuffleOrder[(pos + 1) % shuffleOrder.length];
	}
	if (nextIndex >= s.queue.length) {
		if (s.repeat === 'all') nextIndex = 0;
		else if (fromEnded) {
			player.update((p) => ({ ...p, playing: false }));
			return;
		} else nextIndex = 0;
	}
	const t0 = nowMs();
	player.update((p) => ({
		...p,
		currentIndex: nextIndex,
		playing: true,
		position: 0
	}));
	persistQueueBg();
	await loadCurrent(true);
	console.info(`[menzies-player] switch_ms ${Math.round(nowMs() - t0)} (next)`);
}

export async function prev() {
	const s = get(player);
	if (s.position > 3) {
		await seek(0);
		return;
	}
	let i = s.currentIndex - 1;
	if (s.shuffle && shuffleOrder.length) {
		const pos = shuffleOrder.indexOf(s.currentIndex);
		i = shuffleOrder[(pos - 1 + shuffleOrder.length) % shuffleOrder.length];
	}
	if (i < 0) i = s.repeat === 'all' ? s.queue.length - 1 : 0;
	const t0 = nowMs();
	player.update((p) => ({
		...p,
		currentIndex: i,
		playing: true,
		position: 0
	}));
	persistQueueBg();
	await loadCurrent(true);
	console.info(`[menzies-player] switch_ms ${Math.round(nowMs() - t0)} (prev)`);
}

function rebuildShuffle() {
	const s = get(player);
	shuffleOrder = s.queue.map((_, i) => i);
	for (let i = shuffleOrder.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffleOrder[i], shuffleOrder[j]] = [shuffleOrder[j], shuffleOrder[i]];
	}
}

export function toggleShuffle() {
	player.update((p) => {
		const shuffle = !p.shuffle;
		return { ...p, shuffle };
	});
	if (get(player).shuffle) rebuildShuffle();
}

export function cycleRepeat() {
	player.update((p) => {
		const order: RepeatMode[] = ['off', 'all', 'one'];
		const i = order.indexOf(p.repeat);
		return { ...p, repeat: order[(i + 1) % order.length] };
	});
}

export function addNext(track: TrackRow) {
	player.update((p) => {
		const q = p.queue.slice();
		const insertAt = Math.max(0, p.currentIndex + 1);
		q.splice(insertAt, 0, track);
		return { ...p, queue: q };
	});
	persistQueueBg();
	prefetchNativePlayable(track);
}

export function addToQueue(track: TrackRow) {
	player.update((p) => ({ ...p, queue: [...p.queue, track] }));
	persistQueueBg();
}

export function reorderQueue(from: number, to: number) {
	player.update((p) => {
		const q = p.queue.slice();
		const [item] = q.splice(from, 1);
		q.splice(to, 0, item);
		let currentIndex = p.currentIndex;
		if (from === currentIndex) currentIndex = to;
		else if (from < currentIndex && to >= currentIndex) currentIndex -= 1;
		else if (from > currentIndex && to <= currentIndex) currentIndex += 1;
		return { ...p, queue: q, currentIndex };
	});
	persistQueueBg();
}

export function clearQueue() {
	void pause();
	player.update((p) => ({ ...p, queue: [], currentIndex: -1, playing: false, position: 0 }));
	persistQueueBg();
}

/** Remove one queue slot. Reloads if the current track was removed. */
export async function removeFromQueue(index: number) {
	const s = get(player);
	if (index < 0 || index >= s.queue.length) return;

	const removingCurrent = index === s.currentIndex;
	const wasPlaying = s.playing;

	player.update((p) => {
		const q = p.queue.slice();
		q.splice(index, 1);
		if (!q.length) {
			return { ...p, queue: [], currentIndex: -1, playing: false, position: 0 };
		}
		let currentIndex = p.currentIndex;
		if (index < currentIndex) currentIndex -= 1;
		else if (index === currentIndex) {
			currentIndex = Math.min(currentIndex, q.length - 1);
		}
		return { ...p, queue: q, currentIndex };
	});

	persistQueueBg();
	rebuildShuffle();

	const next = get(player);
	if (!next.queue.length) {
		await pause();
		return;
	}
	if (removingCurrent) {
		await loadCurrent(wasPlaying);
	}
}

export function setAbPoint(which: 'a' | 'b') {
	player.update((p) => {
		const ab = { ...p.abLoop };
		ab[which] = p.position;
		return { ...p, abLoop: ab };
	});
}

export function clearAbLoop() {
	player.update((p) => ({ ...p, abLoop: { a: null, b: null } }));
}

export function setCrossfade(ms: number) {
	player.update((p) => ({ ...p, crossfadeMs: ms }));
}

export function setGapless(on: boolean) {
	player.update((p) => ({ ...p, gapless: on }));
}

export function setEq(preset: string, bands: number[]) {
	player.update((p) => ({ ...p, eqPreset: preset, eqBands: bands }));
}

export function setSleepEndsAt(ts: number | null) {
	player.update((p) => ({ ...p, sleepEndsAt: ts }));
}

export async function toggleFavorite(trackId: string) {
	const s = get(player);
	const t = s.queue.find((x) => x.id === trackId);
	const nextFav = !(t?.favorite);
	await setTrackStats(trackId, { favorite: nextFav });
	player.update((p) => ({
		...p,
		queue: p.queue.map((x) => (x.id === trackId ? { ...x, favorite: nextFav } : x))
	}));
}

export async function setRating(trackId: string, rating: number) {
	await setTrackStats(trackId, { rating });
	player.update((p) => ({
		...p,
		queue: p.queue.map((x) => (x.id === trackId ? { ...x, rating } : x))
	}));
}

if (typeof window !== 'undefined') {
	window.addEventListener('menzies-player-next', () => void next());
	window.addEventListener('menzies-player-prev', () => void prev());
	window.addEventListener('menzies-sleep-fire', () => void pause());
	window.addEventListener('menzies-sleep-cleared', () => setSleepEndsAt(null));
	window.addEventListener('menzies-sleep-set', ((e: CustomEvent<{ endsAt: number | null }>) => {
		setSleepEndsAt(e.detail?.endsAt ?? null);
	}) as EventListener);
	// Capgo MediaSession / audio-focus (not app background). Do not pause on visibility alone.
	window.addEventListener(
		'menzies-player-native-state',
		((e: CustomEvent<{ playing?: boolean }>) => {
			const playing = !!e.detail?.playing;
			player.update((p) => (p.playing === playing ? p : { ...p, playing }));
		}) as EventListener
	);
}
