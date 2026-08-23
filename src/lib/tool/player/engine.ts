import { Capacitor } from '@capacitor/core';
import { resolvePlayableUrl } from '#lib/tool/library/scanner';
import {
	ensureNativePlayable,
	prefetchNativePlayable,
	type PreparedPlayable
} from '#lib/tool/player/playable-uri';
import {
	startPlaybackKeepAlive,
	stopPlaybackKeepAlive
} from '#lib/tool/player/menzies-playback';
import { mediaSessionArtworkSrc } from '#lib/tool/player/notification-artwork';
import type { TrackRow } from '#lib/tool/db/types';

const LOG = '[menzies-player]';

/** Leave headroom so scrub-to-end does not fire Capgo/HTML5 complete → next(). */
export const SEEK_END_HEADROOM_SEC = 0.4;
/** Ignore spurious complete/ended right after a seek (Capgo play({ time }) near end). */
const POST_SEEK_ENDED_SUPPRESS_MS = 500;

export type EngineLoadOptions = {
	/** Already-materialized playable (skip ensureNativePlayable). */
	prepared?: PreparedPlayable | null;
	signal?: AbortSignal;
};

export type EngineMetadata = {
	title: string;
	artist: string;
	album: string;
	artworkUrl?: string | null;
	duration?: number | null;
};

type EndedHandler = () => void;
type TimeHandler = (position: number, duration: number) => void;

/** Clamp scrub/seek so the playhead cannot land in the end-of-track detection window. */
export function clampSeekSeconds(seconds: number, duration: number): number {
	const t = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
	if (!(duration > 0) || !Number.isFinite(duration)) return t;
	const max = Math.max(0, duration - SEEK_END_HEADROOM_SEC);
	return Math.min(t, max);
}

function plog(...args: unknown[]) {
	// Capacitor logcat stringifies objects poorly; keep one readable line.
	const line = args
		.map((a) => {
			if (typeof a === 'string') return a;
			try {
				return JSON.stringify(a);
			} catch {
				return String(a);
			}
		})
		.join(' ');
	console.info(`${LOG} ${line}`);
}

function formatErr(err: unknown): string {
	if (err instanceof Error && err.message) return err.message;
	if (typeof err === 'string' && err) return err;
	if (err && typeof err === 'object' && 'message' in err) {
		const m = (err as { message?: unknown }).message;
		if (typeof m === 'string' && m) return m;
	}
	try {
		return JSON.stringify(err);
	} catch {
		return String(err);
	}
}

function sleep(ms: number) {
	return new Promise<void>((r) => setTimeout(r, ms));
}

function throwIfAborted(signal?: AbortSignal) {
	if (signal?.aborted) {
		const err = new Error('aborted');
		err.name = 'AbortError';
		throw err;
	}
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

class WebAudioEngine {
	private audio = typeof Audio !== 'undefined' ? new Audio() : null;
	private onEnded: EndedHandler | null = null;
	private onTime: TimeHandler | null = null;
	private raf = 0;
	private suppressEndedUntil = 0;

	constructor() {
		if (!this.audio) return;
		this.audio.preload = 'auto';
		this.audio.addEventListener('ended', () => {
			if (Date.now() < this.suppressEndedUntil) {
				plog('suppressing post-seek HTML5 ended (web)');
				return;
			}
			this.onEnded?.();
		});
		this.audio.addEventListener('timeupdate', () => {
			if (!this.audio) return;
			this.onTime?.(this.audio.currentTime, this.audio.duration || 0);
		});
		this.audio.addEventListener('error', () => {
			const code = this.audio?.error?.code;
			const msg = this.audio?.error?.message;
			console.error(LOG, 'WebAudioEngine media error', { code, msg });
		});
	}

	async load(track: TrackRow, meta?: EngineMetadata, _opts?: EngineLoadOptions) {
		if (!this.audio) return;
		const src = resolvePlayableUrl(track.uri);
		if (!src) throw new Error('No playable URL for this track (re-pick the folder on web).');
		this.audio.src = src;
		this.audio.load();
		if (meta) this.setMetadata(meta);
	}

	/** Web: nothing to prefetch beyond browser cache. */
	prefetchTrack(_track: TrackRow) {
		/* no-op */
	}

	async play() {
		await this.audio?.play();
		this.bindMediaSession();
	}

	async pause() {
		this.audio?.pause();
	}

	async seek(seconds: number) {
		const dur = this.getDuration();
		const target = clampSeekSeconds(seconds, dur);
		this.suppressEndedUntil = Date.now() + POST_SEEK_ENDED_SUPPRESS_MS;
		if (this.audio) this.audio.currentTime = target;
	}

	async setRate(rate: number) {
		if (this.audio) this.audio.playbackRate = rate;
	}

	getPosition(): number {
		return this.audio?.currentTime ?? 0;
	}

	getDuration(): number {
		return this.audio?.duration || 0;
	}

	setEndedHandler(h: EndedHandler | null) {
		this.onEnded = h;
	}

	setTimeHandler(h: TimeHandler | null) {
		this.onTime = h;
	}

	setMetadata(meta: EngineMetadata) {
		if (!('mediaSession' in navigator)) return;
		const art = mediaSessionArtworkSrc(meta.artworkUrl);
		navigator.mediaSession.metadata = new MediaMetadata({
			title: meta.title,
			artist: meta.artist,
			album: meta.album,
			artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : []
		});
	}

	private bindMediaSession() {
		if (!('mediaSession' in navigator)) return;
		navigator.mediaSession.setActionHandler('play', () => void this.play());
		navigator.mediaSession.setActionHandler('pause', () => void this.pause());
		navigator.mediaSession.setActionHandler('previoustrack', () => {
			window.dispatchEvent(new CustomEvent('menzies-player-prev'));
		});
		navigator.mediaSession.setActionHandler('nexttrack', () => {
			window.dispatchEvent(new CustomEvent('menzies-player-next'));
		});
		navigator.mediaSession.setActionHandler('seekto', (e) => {
			if (typeof e.seekTime === 'number') void this.seek(e.seekTime);
		});
	}

	async setVolume(v: number) {
		if (this.audio) this.audio.volume = Math.min(1, Math.max(0, v));
	}

	isReady(): boolean {
		return !!this.audio?.src;
	}

	destroy() {
		cancelAnimationFrame(this.raf);
		this.audio?.pause();
		if (this.audio) this.audio.src = '';
	}
}

/**
 * Native: Capgo first (file://), then HTMLAudioElement + convertFileSrc fallback.
 *
 * Capgo Android bug: play() only starts inside MediaPlayer.onSeekComplete. seekTo(0)
 * often does not fire when already at 0, so we pass a tiny non-zero start time.
 */
class NativeAudioEngine {
	private assetId = 'menzies-a';
	private nextAssetId = 'menzies-b';
	private onEnded: EndedHandler | null = null;
	private onTime: TimeHandler | null = null;
	private NativeAudio: typeof import('@capgo/capacitor-native-audio').NativeAudio | null = null;
	private position = 0;
	private duration = 0;
	private timer: ReturnType<typeof setInterval> | null = null;
	private paused = false;
	private configured = false;
	private completeHandle: { remove: () => Promise<void> } | null = null;
	private playbackStateHandle: { remove: () => Promise<void> } | null = null;
	private ending = false;
	private backend: 'capgo' | 'html5' | null = null;
	private html: HTMLAudioElement | null = null;
	private prepared: PreparedPlayable | null = null;
	private meta: EngineMetadata | undefined;
	private lastTrack: TrackRow | null = null;
	private lastLoadError: string | null = null;
	/** After seek, ignore Capgo complete / near-end poll so scrubbing never skips. */
	private suppressEndedUntil = 0;
	/** Capgo-preloaded upcoming track (file cache + NativeAudio asset). */
	private pendingNext: { trackId: string; assetId: string; prepared: PreparedPlayable } | null =
		null;
	private prefetchGen = 0;

	/**
	 * Capgo's Capacitor proxy traps `.then`, so returning the plugin from an `async`
	 * function makes Promise.resolve treat it as a thenable and throw
	 * `NativeAudio.then() is not implemented on android`.
	 */
	private async ensureNativeApi() {
		if (!this.NativeAudio) {
			const mod = await import('@capgo/capacitor-native-audio');
			this.NativeAudio = mod.NativeAudio;
		}
	}

	private api(): typeof import('@capgo/capacitor-native-audio').NativeAudio {
		if (!this.NativeAudio) {
			throw new Error('NativeAudio plugin not loaded');
		}
		return this.NativeAudio;
	}

	/** True after a successful load() until the next load clears it. */
	isReady(): boolean {
		return this.backend === 'capgo' || this.backend === 'html5';
	}

	async load(track: TrackRow, meta?: EngineMetadata, opts?: EngineLoadOptions) {
		const signal = opts?.signal;
		throwIfAborted(signal);
		this.paused = false;
		this.ending = false;
		this.suppressEndedUntil = 0;
		this.position = 0;
		this.duration = track.duration ?? 0;
		this.meta = meta;
		this.lastTrack = track;
		this.lastLoadError = null;
		this.stopPoll();
		this.teardownHtml();

		// Hot path: Capgo already preloaded this track on the spare asset.
		if (
			this.pendingNext?.trackId === track.id &&
			this.pendingNext.prepared.fileUri
		) {
			const swap = this.pendingNext;
			this.pendingNext = null;
			try {
				await this.ensureNativeApi();
				const NativeAudio = this.api();
				try {
					await NativeAudio.unload({ assetId: this.assetId });
				} catch {
					/* */
				}
				this.assetId = swap.assetId;
				this.nextAssetId = this.assetId === 'menzies-a' ? 'menzies-b' : 'menzies-a';
				this.prepared = swap.prepared;
				this.backend = 'capgo';
				plog('backend=capgo (preloaded swap)', swap.prepared.fileUri);
				this.startPoll();
				void this.refreshDuration();
				return;
			} catch (e) {
				plog('preloaded swap failed, full load', formatErr(e));
			}
		}

		this.backend = null;
		this.prepared = null;

		let prepared: PreparedPlayable | null = opts?.prepared ?? null;
		let prepareErr: string | null = null;
		let capgoErr: string | null = null;

		if (!prepared) {
			try {
				prepared = await ensureNativePlayable(track, { signal });
				this.prepared = prepared;
			} catch (e) {
				if (isAbortError(e) || signal?.aborted) throw e;
				prepareErr = formatErr(e);
				plog('ensureNativePlayable failed', prepareErr);
			}
		} else {
			this.prepared = prepared;
		}
		throwIfAborted(signal);

		if (prepared) {
			try {
				await this.loadCapgo(prepared, meta, signal);
				this.backend = 'capgo';
				plog('backend=capgo', prepared.fileUri);
				this.startPoll();
				return;
			} catch (e) {
				if (isAbortError(e) || signal?.aborted) throw e;
				capgoErr = formatErr(e);
				plog('Capgo load failed after clear error; HTML5 last resort', capgoErr);
			}

			throwIfAborted(signal);
			try {
				await this.loadHtml5(prepared.webSrc, meta);
				this.backend = 'html5';
				plog('backend=html5 (cache)', prepared.webSrc);
				return;
			} catch (e) {
				if (isAbortError(e) || signal?.aborted) throw e;
				plog('HTML5 cache src failed', formatErr(e));
			}
		}

		// Last resort: play original SAF/content URI through the WebView bridge (no Capgo).
		if (await this.tryDirectHtml5(track, prepared, meta)) return;

		const parts = [
			prepareErr ? `prepare: ${prepareErr}` : null,
			capgoErr ? `Capgo: ${capgoErr}` : null
		].filter(Boolean);
		this.lastLoadError = parts.length
			? parts.join('; ')
			: 'Could not play track (Capgo and HTML5 both failed).';
		throw new Error(this.lastLoadError);
	}

	/**
	 * Materialize next track into cache and Capgo spare asset while current plays.
	 */
	prefetchTrack(track: TrackRow) {
		const gen = ++this.prefetchGen;
		prefetchNativePlayable(track);
		void (async () => {
			try {
				const prepared = await ensureNativePlayable(track);
				if (gen !== this.prefetchGen) return;
				await this.ensureNativeApi();
				const NativeAudio = this.api();
				const spare = this.nextAssetId;
				try {
					await NativeAudio.unload({ assetId: spare });
				} catch {
					/* */
				}
				if (gen !== this.prefetchGen) return;
				await NativeAudio.preload({
					assetId: spare,
					assetPath: prepared.fileUri,
					audioChannelNum: 1,
					isUrl: true,
					notificationMetadata: {
						title: track.title,
						artist: track.artistName || 'Unknown artist',
						album: track.albumName || 'Unknown album'
					}
				});
				if (gen !== this.prefetchGen) {
					try {
						await NativeAudio.unload({ assetId: spare });
					} catch {
						/* */
					}
					return;
				}
				this.pendingNext = { trackId: track.id, assetId: spare, prepared };
				plog('prefetch Capgo ready', { id: track.id, assetId: spare });
			} catch (e) {
				if (gen !== this.prefetchGen) return;
				plog('prefetch Capgo skipped', formatErr(e));
			}
		})();
	}

	private async tryDirectHtml5(
		track: TrackRow,
		prepared: PreparedPlayable | null,
		meta?: EngineMetadata
	): Promise<boolean> {
		const raw = track.uri?.trim() || prepared?.source?.trim() || '';
		if (
			!(
				raw.startsWith('content://') ||
				raw.startsWith('file://') ||
				(raw.startsWith('/') && !raw.startsWith('//'))
			)
		) {
			return false;
		}
		const webSrc = Capacitor.convertFileSrc(
			raw.startsWith('/') && !raw.startsWith('file:') ? `file://${raw}` : raw
		);
		try {
			await this.loadHtml5(webSrc, meta);
			this.backend = 'html5';
			this.prepared = {
				fileUri: raw.startsWith('file://')
					? raw
					: prepared?.fileUri || '',
				webSrc,
				source: raw
			};
			plog('backend=html5 (direct convertFileSrc)', webSrc);
			return true;
		} catch (e) {
			plog('HTML5 direct convertFileSrc failed', formatErr(e));
			return false;
		}
	}

	private async loadCapgo(
		prepared: PreparedPlayable,
		meta?: EngineMetadata,
		signal?: AbortSignal
	) {
		throwIfAborted(signal);
		await this.ensureNativeApi();
		throwIfAborted(signal);
		const NativeAudio = this.api();
		const assetPath = prepared.fileUri;
		if (!assetPath.startsWith('file://') && !/^https?:\/\//i.test(assetPath)) {
			throw new Error(`Unplayable Capgo path: ${assetPath}`);
		}

		if (!this.configured) {
			try {
				// backgroundPlayback: Capgo pauses on Activity.onPause (screen lock) unless set.
				// showNotification: MediaSession / lock-screen controls.
				// focus: request audio focus (Capgo pauses on exclusive loss).
				// Do not set `background: true` (sets MODE_IN_COMMUNICATION; bad for music).
				await NativeAudio.configure({
					showNotification: true,
					focus: true,
					backgroundPlayback: true
				});
				this.configured = true;
				plog('Capgo configured', {
					showNotification: true,
					focus: true,
					backgroundPlayback: true
				});
			} catch (e) {
				plog('configure warning', formatErr(e));
			}
		}
		throwIfAborted(signal);

		if (!this.completeHandle) {
			try {
				this.completeHandle = await NativeAudio.addListener('complete', (ev) => {
					if (ev.assetId !== this.assetId || this.ending || this.backend !== 'capgo') return;
					if (this.shouldSuppressEnded('Capgo complete')) {
						this.scheduleEndedRecheck();
						return;
					}
					this.ending = true;
					this.onEnded?.();
				});
			} catch (e) {
				plog('complete listener warning', formatErr(e));
			}
		}

		if (!this.playbackStateHandle) {
			try {
				this.playbackStateHandle = await NativeAudio.addListener('playbackState', (ev) => {
					if (ev.assetId !== this.assetId || this.backend !== 'capgo') return;
					// Lock-screen / audio-focus / notification transport; keep FGS + UI in sync.
					const playing = ev.state === 'playing' || !!ev.isPlaying;
					this.paused = !playing;
					plog('Capgo playbackState', { state: ev.state, reason: ev.reason, playing });
					if (playing) {
						void startPlaybackKeepAlive({
							title: this.meta?.title,
							artist: this.meta?.artist
						});
					} else {
						void stopPlaybackKeepAlive();
					}
					if (typeof window !== 'undefined') {
						window.dispatchEvent(
							new CustomEvent('menzies-player-native-state', {
								detail: { playing, reason: ev.reason }
							})
						);
					}
				});
			} catch (e) {
				plog('playbackState listener warning', formatErr(e));
			}
		}
		throwIfAborted(signal);

		try {
			await NativeAudio.unload({ assetId: this.assetId });
		} catch {
			/* first load */
		}
		throwIfAborted(signal);

		await NativeAudio.preload({
			assetId: this.assetId,
			assetPath,
			audioChannelNum: 1,
			isUrl: true,
			notificationMetadata: meta
				? {
						title: meta.title,
						artist: meta.artist,
						album: meta.album,
						artworkUrl: meta.artworkUrl || undefined
					}
				: undefined
		});
		throwIfAborted(signal);
		plog('Capgo notificationMetadata', {
			title: meta?.title,
			artist: meta?.artist,
			album: meta?.album,
			artworkUrl: meta?.artworkUrl
				? meta.artworkUrl.startsWith('file://')
					? 'file://…'
					: meta.artworkUrl.startsWith('http')
						? 'http…'
						: meta.artworkUrl.slice(0, 32)
				: null
		});

		// Duration refreshes via poll; do not block first audio byte on getDuration.
		void this.refreshDuration();
	}

	private async refreshDuration() {
		if (this.backend !== 'capgo' && this.backend !== null) return;
		try {
			await this.ensureNativeApi();
			const d = await this.api().getDuration({ assetId: this.assetId });
			if (d.duration > 0) this.duration = d.duration;
		} catch {
			/* keep track duration */
		}
	}

	private async loadHtml5(webSrc: string, meta?: EngineMetadata) {
		try {
			await this.ensureNativeApi();
			await this.api().unload({ assetId: this.assetId });
		} catch {
			/* ignore */
		}

		const audio = typeof Audio !== 'undefined' ? new Audio() : null;
		if (!audio) throw new Error('HTMLAudioElement unavailable');
		this.html = audio;
		audio.preload = 'auto';
		audio.src = webSrc;

		await new Promise<void>((resolve, reject) => {
			let settled = false;
			const finish = (fn: () => void) => {
				if (settled) return;
				settled = true;
				cleanup();
				fn();
			};
			const onReady = () => finish(() => resolve());
			const onErr = () => {
				const code = audio.error?.code;
				const msg = audio.error?.message || `media error code ${code ?? '?'}`;
				finish(() => reject(new Error(msg)));
			};
			const cleanup = () => {
				audio.removeEventListener('canplay', onReady);
				audio.removeEventListener('loadedmetadata', onReady);
				audio.removeEventListener('error', onErr);
			};
			audio.addEventListener('canplay', onReady);
			audio.addEventListener('loadedmetadata', onReady);
			audio.addEventListener('error', onErr);
			audio.load();
			void sleep(8000).then(() => {
				if (settled || this.html !== audio) return;
				if (audio.readyState >= 1) onReady();
				else onErr();
			});
		});

		audio.addEventListener('ended', () => {
			if (this.backend !== 'html5' || this.ending) return;
			if (this.shouldSuppressEnded('HTML5 ended')) {
				this.scheduleEndedRecheck();
				return;
			}
			this.ending = true;
			this.onEnded?.();
		});
		audio.addEventListener('timeupdate', () => {
			if (this.backend !== 'html5' || !this.html) return;
			this.position = this.html.currentTime;
			this.duration = this.html.duration || this.duration;
			this.onTime?.(this.position, this.duration);
		});

		if (meta && 'mediaSession' in navigator) {
			const art = mediaSessionArtworkSrc(meta.artworkUrl);
			navigator.mediaSession.metadata = new MediaMetadata({
				title: meta.title,
				artist: meta.artist,
				album: meta.album,
				artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : []
			});
		}

		if (audio.duration && Number.isFinite(audio.duration)) {
			this.duration = audio.duration;
		}
	}

	private teardownHtml() {
		if (this.html) {
			this.html.pause();
			this.html.removeAttribute('src');
			this.html.load();
			this.html = null;
		}
	}

	private async fallbackToHtml5(reason: string) {
		plog('falling back to HTML5:', reason);
		this.stopPoll();
		this.backend = null;

		const webSrc = this.prepared?.webSrc;
		if (webSrc) {
			try {
				await this.loadHtml5(webSrc, this.meta);
				this.backend = 'html5';
				return;
			} catch (e) {
				plog('HTML5 prepared webSrc failed', formatErr(e));
			}
		}

		const raw = this.prepared?.fileUri || this.prepared?.source || '';
		if (
			raw.startsWith('content://') ||
			raw.startsWith('file://') ||
			(raw.startsWith('/') && !raw.startsWith('//'))
		) {
			const direct = Capacitor.convertFileSrc(
				raw.startsWith('/') && !raw.startsWith('file:') ? `file://${raw}` : raw
			);
			await this.loadHtml5(direct, this.meta);
			this.backend = 'html5';
			if (this.prepared) this.prepared = { ...this.prepared, webSrc: direct };
			return;
		}

		throw new Error(
			this.prepared
				? `HTML5 fallback failed after: ${reason}`
				: `Nothing loaded to play (${reason}). Try the track again.`
		);
	}

	private async playHtml5() {
		if (!this.html) throw new Error('HTML5 audio not loaded');
		// WebView HTML5 audio is paused when the screen locks / app backgrounds.
		// Prefer Capgo on native for continuous playback after screen off.
		plog(
			'HTML5 backend: background/screen-off playback is limited; Capgo is preferred on native'
		);
		await this.html.play();
		this.paused = false;
		this.ending = false;
		void stopPlaybackKeepAlive();
	}

	async play() {
		if (this.backend === 'html5') {
			await this.playHtml5();
			return;
		}

		if (this.backend !== 'capgo') {
			throw new Error(
				this.lastLoadError
					? `No audio backend loaded (${this.lastLoadError})`
					: 'No audio backend loaded. Tap the track again to reload.'
			);
		}

		await this.ensureNativeApi();
		const NativeAudio = this.api();
		try {
			// Prefer resume(): Capgo play() seeks then waits for onSeekComplete; Android
			// SEEK_NEXT_SYNC can no-op when the snap equals current position (silence).
			// resume() calls MediaPlayer.start() directly after preload.
			if (this.paused) {
				await NativeAudio.resume({ assetId: this.assetId });
			} else {
				try {
					await NativeAudio.resume({ assetId: this.assetId });
				} catch {
					await NativeAudio.play({ assetId: this.assetId, time: 0.05 });
				}
			}
			this.paused = false;
			this.ending = false;

			// FGS must not delay audible start.
			void startPlaybackKeepAlive({
				title: this.meta?.title,
				artist: this.meta?.artist
			});

			// Short verify only; avoid 270ms+ sleeps on the hot path.
			await sleep(40);
			let playing = false;
			try {
				playing = !!(await NativeAudio.isPlaying({ assetId: this.assetId })).isPlaying;
			} catch {
				playing = false;
			}
			if (!playing) {
				plog('Capgo play resolved but isPlaying=false; one nudge');
				try {
					await NativeAudio.play({ assetId: this.assetId, time: 0.05 });
				} catch {
					/* */
				}
				try {
					await NativeAudio.resume({ assetId: this.assetId });
				} catch {
					/* */
				}
				await sleep(50);
				try {
					playing = !!(await NativeAudio.isPlaying({ assetId: this.assetId })).isPlaying;
				} catch {
					playing = false;
				}
			}
			if (!playing) {
				// Capgo clearly failed to start: only now fall back to HTML5.
				await this.fallbackToHtml5('Capgo did not start playback');
				await this.playHtml5();
				return;
			}
		} catch (e) {
			const msg = formatErr(e);
			plog('Capgo play error, HTML5 fallback', msg);
			await this.fallbackToHtml5(msg);
			await this.playHtml5();
		}
	}

	async pause() {
		if (this.backend === 'html5') {
			this.html?.pause();
			this.paused = true;
			void stopPlaybackKeepAlive();
			return;
		}
		if (this.backend !== 'capgo') {
			this.paused = true;
			void stopPlaybackKeepAlive();
			return;
		}
		await this.ensureNativeApi();
		await this.api().pause({ assetId: this.assetId });
		this.paused = true;
		void stopPlaybackKeepAlive();
	}

	/** After seek, Capgo getCurrentTime can lag; keep UI on target briefly. */
	private seekGuardUntil = 0;
	private seekGuardTarget = 0;
	private endedRecheckTimer: ReturnType<typeof setTimeout> | null = null;

	private shouldSuppressEnded(kind: string): boolean {
		if (Date.now() >= this.suppressEndedUntil && Date.now() >= this.seekGuardUntil) {
			return false;
		}
		plog(`suppressing post-seek ${kind}`);
		return true;
	}

	/**
	 * If Capgo/HTML5 fired complete during the post-seek suppress window, re-check after
	 * the window so a real end-of-track (seek near end, then finish) still advances.
	 */
	private scheduleEndedRecheck() {
		if (this.endedRecheckTimer) clearTimeout(this.endedRecheckTimer);
		const wait = Math.max(
			50,
			Math.max(this.suppressEndedUntil, this.seekGuardUntil) - Date.now() + 40
		);
		this.endedRecheckTimer = setTimeout(() => {
			this.endedRecheckTimer = null;
			if (this.ending) return;
			if (Date.now() < this.suppressEndedUntil || Date.now() < this.seekGuardUntil) {
				this.scheduleEndedRecheck();
				return;
			}
			const nearEnd =
				this.duration > 0 && this.position >= this.duration - SEEK_END_HEADROOM_SEC;
			if (!nearEnd) return;
			plog('honoring deferred end after post-seek suppress');
			this.ending = true;
			this.onEnded?.();
		}, wait);
	}

	async seek(seconds: number) {
		const target = clampSeekSeconds(seconds, this.duration || this.getDuration());
		this.suppressEndedUntil = Date.now() + POST_SEEK_ENDED_SUPPRESS_MS;
		if (this.endedRecheckTimer) {
			clearTimeout(this.endedRecheckTimer);
			this.endedRecheckTimer = null;
		}
		if (this.backend === 'html5') {
			if (this.html) this.html.currentTime = target;
			this.position = target;
			this.onTime?.(this.position, this.duration);
			return;
		}
		if (this.backend !== 'capgo') {
			this.position = target;
			return;
		}
		await this.ensureNativeApi();
		const NativeAudio = this.api();
		try {
			/*
			 * Capgo Android quirk: resume() calls MediaPlayer.start() but never sets
			 * mediaState to PLAYING (stays PREPARED). setCurrentTime only seeks when
			 * mediaState is PLAYING or PAUSE, so it silently no-ops after resume().
			 * play({ time }) goes through invokePlay → seek → onSeekComplete → PLAYING.
			 */
			if (this.paused) {
				await NativeAudio.setCurrentTime({ assetId: this.assetId, time: target });
				let actual = target;
				try {
					actual = (await NativeAudio.getCurrentTime({ assetId: this.assetId })).currentTime;
				} catch {
					/* verify best-effort */
				}
				if (Math.abs(actual - target) > 0.75) {
					plog('Capgo setCurrentTime no-op while paused; play+pause seek', {
						target,
						actual
					});
					await NativeAudio.play({ assetId: this.assetId, time: target });
					await NativeAudio.pause({ assetId: this.assetId });
					this.paused = true;
				}
			} else {
				await NativeAudio.play({ assetId: this.assetId, time: target });
				this.paused = false;
				this.ending = false;
			}
			this.position = target;
			this.seekGuardTarget = target;
			this.seekGuardUntil = Date.now() + 900;
			this.onTime?.(this.position, this.duration);
		} catch (e) {
			plog('Capgo seek failed', formatErr(e));
			throw e;
		}
	}

	async setRate(rate: number) {
		if (this.backend === 'html5') {
			if (this.html) this.html.playbackRate = rate;
			return;
		}
		if (this.backend !== 'capgo') return;
		await this.ensureNativeApi();
		try {
			await this.api().setRate({ assetId: this.assetId, rate });
		} catch {
			/* unsupported */
		}
	}

	getPosition(): number {
		if (this.backend === 'html5') return this.html?.currentTime ?? this.position;
		return this.position;
	}

	getDuration(): number {
		if (this.backend === 'html5') return this.html?.duration || this.duration;
		return this.duration;
	}

	setEndedHandler(h: EndedHandler | null) {
		this.onEnded = h;
	}

	setTimeHandler(h: TimeHandler | null) {
		this.onTime = h;
	}

	setMetadata(meta: EngineMetadata) {
		this.meta = meta;
		if (this.backend === 'html5' && 'mediaSession' in navigator) {
			const art = mediaSessionArtworkSrc(meta.artworkUrl);
			navigator.mediaSession.metadata = new MediaMetadata({
				title: meta.title,
				artist: meta.artist,
				album: meta.album,
				artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : []
			});
		}
		/* Capgo notification metadata is set at preload; next load refreshes it */
	}

	async setVolume(v: number) {
		const vol = Math.min(1, Math.max(0, v));
		if (this.backend === 'html5') {
			if (this.html) this.html.volume = vol;
			return;
		}
		if (this.backend !== 'capgo') return;
		await this.ensureNativeApi();
		await this.api().setVolume({ assetId: this.assetId, volume: vol });
	}

	private startPoll() {
		this.stopPoll();
		this.timer = setInterval(() => {
			if (this.backend !== 'capgo') return;
			void (async () => {
				try {
					await this.ensureNativeApi();
					const NativeAudio = this.api();
					const t = await NativeAudio.getCurrentTime({ assetId: this.assetId });
					let pos = t.currentTime;
					// Refresh duration less often than position (lighter main-thread / bridge).
					if (this.duration <= 0 || Math.floor(pos) % 5 === 0) {
						try {
							const d = await NativeAudio.getDuration({ assetId: this.assetId });
							if (d.duration > 0) this.duration = d.duration;
						} catch {
							/* */
						}
					}
					// Ignore stale poll samples until Capgo finishes seeking.
					if (
						Date.now() < this.seekGuardUntil &&
						Math.abs(pos - this.seekGuardTarget) > 1.25
					) {
						pos = this.seekGuardTarget;
					} else if (Date.now() < this.seekGuardUntil) {
						this.seekGuardUntil = 0;
					}
					this.position = pos;
					this.onTime?.(this.position, this.duration);
					if (
						!this.ending &&
						this.duration > 0 &&
						this.position >= this.duration - SEEK_END_HEADROOM_SEC &&
						!this.paused
					) {
						if (this.shouldSuppressEnded('near-end poll complete')) {
							this.scheduleEndedRecheck();
							return;
						}
						this.ending = true;
						this.onEnded?.();
					}
				} catch {
					/* */
				}
			})();
		}, 500);
	}

	private stopPoll() {
		if (this.timer) {
			clearInterval(this.timer);
			this.timer = null;
		}
	}

	destroy() {
		this.stopPoll();
		if (this.endedRecheckTimer) {
			clearTimeout(this.endedRecheckTimer);
			this.endedRecheckTimer = null;
		}
		this.teardownHtml();
		void this.completeHandle?.remove();
		this.completeHandle = null;
		void this.playbackStateHandle?.remove();
		this.playbackStateHandle = null;
		void stopPlaybackKeepAlive();
	}
}

export type AudioEngine = WebAudioEngine | NativeAudioEngine;

export function createAudioEngine(): AudioEngine {
	const native = Capacitor.isNativePlatform();
	plog('createAudioEngine', { native, platform: Capacitor.getPlatform() });
	if (native) return new NativeAudioEngine();
	return new WebAudioEngine();
}

export function trackToMeta(track: TrackRow, artworkUrl?: string | null): EngineMetadata {
	return {
		title: track.title,
		artist: track.artistName || 'Unknown artist',
		album: track.albumName || 'Unknown album',
		artworkUrl,
		duration: track.duration
	};
}
