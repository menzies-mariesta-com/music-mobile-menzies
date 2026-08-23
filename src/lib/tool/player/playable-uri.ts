import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { ScopedStorage } from '@daniele-rolli/capacitor-scoped-storage';
import type { TrackRow } from '#lib/tool/db/types';
import { PATHS } from '#lib/tool/paths';
import { getPersistedFolder, toScopedFolderRef } from '#lib/tool/library/folder';

const LOG = '[menzies-player]';
/** Binary chunk size for cache writes (keeps bridge base64 under ~1MB). */
const WRITE_CHUNK = 512 * 1024;
/** Cap in-memory prepared hits so skip/next of recent tracks stays warm. */
const MEMO_MAX = 24;

export type PreparedPlayable = {
	/** Absolute file:// URI for Capgo NativeAudio (isUrl: true). */
	fileUri: string;
	/** WebView-reachable URL (Capacitor.convertFileSrc). */
	webSrc: string;
	/** Original track locator for logs. */
	source: string;
	/** Track id when prepared from a TrackRow (cache key). */
	trackId?: string;
};

export type PrepareOptions = {
	signal?: AbortSignal;
};

const memo = new Map<string, PreparedPlayable>();
/** In-flight prepares share one promise per track id (dedupe concurrent taps). */
const inflight = new Map<string, Promise<PreparedPlayable>>();

/**
 * Capgo NativeAudio only plays bundled assets, file://, or http(s).
 * Android SAF tracks are content:// — copy into app cache and return file:// + convertFileSrc.
 * Reuses per-track cache files when size still matches.
 */
export async function ensureNativePlayable(
	track: TrackRow,
	opts?: PrepareOptions
): Promise<PreparedPlayable> {
	const signal = opts?.signal;
	throwIfAborted(signal);

	const cached = memo.get(track.id);
	if (cached) {
		plog('prepare memo hit', { id: track.id, title: track.title });
		return cached;
	}

	const existing = inflight.get(track.id);
	if (existing) {
		plog('prepare join inflight', { id: track.id });
		const prepared = await existing;
		throwIfAborted(signal);
		return prepared;
	}

	const source = track.uri?.trim() || track.relativePath || track.fileName || '(unknown)';
	plog('prepare', {
		id: track.id,
		title: track.title,
		uri: track.uri,
		relativePath: track.relativePath
	});

	const run = (async (): Promise<PreparedPlayable> => {
		try {
			if (track.pinPath) {
				const fileUri = await uriFromFilesystemPath(track.pinPath, Directory.Data);
				return finish(fileUri, source, track.id);
			}

			const raw = track.uri?.trim() || '';
			if (raw.startsWith('file://')) {
				return finish(normalizeFileUri(raw), source, track.id);
			}
			if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/_capacitor')) {
				return finish(normalizeFileUri(`file://${raw}`), source, track.id);
			}

			const fileUri = await materializeSafTrack(track, signal);
			return finish(fileUri, source, track.id);
		} catch (err) {
			if (isAbortError(err) || signal?.aborted) throw err;
			const msg = formatErr(err);
			plog('prepare FAILED', msg);
			throw new Error(`Could not prepare audio for playback: ${msg}`);
		}
	})();

	inflight.set(track.id, run);
	try {
		const prepared = await run;
		remember(track.id, prepared);
		return prepared;
	} finally {
		inflight.delete(track.id);
	}
}

/** Warm SAF/file cache for an upcoming queue track (does not touch Capgo). */
export function prefetchNativePlayable(track: TrackRow): void {
	void ensureNativePlayable(track).catch((err) => {
		plog('prefetch failed', track.id, formatErr(err));
	});
}

/** @deprecated Prefer ensureNativePlayable; kept for call sites that only need file://. */
export async function ensureNativePlayableUri(track: TrackRow): Promise<string> {
	const prepared = await ensureNativePlayable(track);
	return prepared.fileUri;
}

function remember(trackId: string, prepared: PreparedPlayable) {
	if (memo.has(trackId)) memo.delete(trackId);
	memo.set(trackId, prepared);
	while (memo.size > MEMO_MAX) {
		const oldest = memo.keys().next().value;
		if (oldest == null) break;
		memo.delete(oldest);
	}
}

function finish(fileUri: string, source: string, trackId?: string): PreparedPlayable {
	const normalized = normalizeFileUri(fileUri);
	if (!normalized.startsWith('file://') && !/^https?:\/\//i.test(normalized)) {
		throw new Error(`Expected file:// after prepare, got: ${normalized}`);
	}
	const webSrc = Capacitor.convertFileSrc(normalized);
	plog('prepared', { fileUri: normalized, webSrc, source, trackId });
	return { fileUri: normalized, webSrc, source, trackId };
}

function cacheRelPath(track: TrackRow): string {
	const ext = (track.format || track.fileName.split('.').pop() || 'bin').replace(
		/[^a-z0-9]/gi,
		''
	);
	const safeId = track.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96) || 'track';
	return `${PATHS.cache}/play/${safeId}.${ext || 'bin'}`;
}

async function materializeSafTrack(track: TrackRow, signal?: AbortSignal): Promise<string> {
	throwIfAborted(signal);
	const cachePath = cacheRelPath(track);

	try {
		await Filesystem.mkdir({
			path: `${PATHS.cache}/play`,
			directory: Directory.Cache,
			recursive: true
		});
	} catch (e) {
		const msg = formatErr(e).toLowerCase();
		if (!msg.includes('already exists') && !msg.includes('exists')) {
			throw e;
		}
	}

	const reused = await tryReuseCachedFile(track, cachePath);
	if (reused) {
		plog('prepare cache hit', { id: track.id, path: cachePath });
		return reused;
	}

	const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
	const raw = track.uri?.trim() || '';
	// Prefer WebView bridge for content:// / known http(s) — avoids huge ScopedStorage base64 in one shot.
	if (raw.startsWith('content://') || raw.startsWith('file://') || /^https?:\/\//i.test(raw)) {
		try {
			const bridged = Capacitor.convertFileSrc(raw);
			const res = await fetch(bridged, { signal });
			throwIfAborted(signal);
			if (!res.ok) throw new Error(`fetch ${res.status} for ${bridged}`);
			const blob = await res.blob();
			throwIfAborted(signal);
			if (!blob.size) throw new Error('Empty audio blob from convertFileSrc fetch');
			await writeBlobToCache(blob, cachePath, signal);
			const uri = await uriFromFilesystemPath(cachePath, Directory.Cache);
			plog('prepare saf copy ms', Math.round(now() - t0), { id: track.id, bytes: blob.size });
			return uri;
		} catch (e) {
			if (isAbortError(e) || signal?.aborted) throw e;
			plog('convertFileSrc fetch copy failed, trying ScopedStorage', formatErr(e));
		}
	}

	throwIfAborted(signal);
	const picked = await getPersistedFolder();
	if (!picked?.uri) {
		throw new Error('No music folder selected. Pick a folder in Library settings.');
	}
	const folder = toScopedFolderRef(picked);
	const path = raw.startsWith('content://') ? raw : track.relativePath || raw;
	if (!path) throw new Error('Track has no file path to play.');

	const { data } = await ScopedStorage.readFile({
		folder,
		path,
		encoding: 'base64'
	});
	throwIfAborted(signal);
	if (!data) throw new Error('Could not read audio file from the music folder.');

	await writeBase64ToCache(data, cachePath, signal);
	const uri = await uriFromFilesystemPath(cachePath, Directory.Cache);
	plog('prepare scoped copy ms', Math.round(now() - t0), { id: track.id, b64Chars: data.length });
	return uri;
}

async function tryReuseCachedFile(track: TrackRow, cachePath: string): Promise<string | null> {
	try {
		const st = await Filesystem.stat({ path: cachePath, directory: Directory.Cache });
		const size = typeof st.size === 'number' ? st.size : Number(st.size);
		if (track.fileSize != null && Number.isFinite(size) && size > 0) {
			if (size !== Number(track.fileSize)) {
				plog('prepare cache stale size', {
					id: track.id,
					cached: size,
					expected: track.fileSize
				});
				return null;
			}
		} else if (!(size > 0)) {
			return null;
		}
		return uriFromFilesystemPath(cachePath, Directory.Cache);
	} catch {
		return null;
	}
}

async function writeBlobToCache(blob: Blob, cachePath: string, signal?: AbortSignal): Promise<void> {
	let offset = 0;
	let first = true;
	while (offset < blob.size) {
		throwIfAborted(signal);
		const slice = blob.slice(offset, offset + WRITE_CHUNK);
		const bytes = new Uint8Array(await slice.arrayBuffer());
		const b64 = bytesToBase64(bytes);
		if (first) {
			await Filesystem.writeFile({
				path: cachePath,
				data: b64,
				directory: Directory.Cache
			});
			first = false;
		} else {
			await Filesystem.appendFile({
				path: cachePath,
				data: b64,
				directory: Directory.Cache
			});
		}
		offset += WRITE_CHUNK;
	}
}

async function writeBase64ToCache(
	data: string,
	cachePath: string,
	signal?: AbortSignal
): Promise<void> {
	const chunkChars = Math.max(4, Math.floor((WRITE_CHUNK * 4) / 3 / 4) * 4);
	let offset = 0;
	let first = true;
	while (offset < data.length) {
		throwIfAborted(signal);
		let end = Math.min(offset + chunkChars, data.length);
		if (end < data.length) end -= end % 4;
		if (end <= offset) end = Math.min(offset + 4, data.length);
		const part = data.slice(offset, end);
		if (first) {
			await Filesystem.writeFile({
				path: cachePath,
				data: part,
				directory: Directory.Cache
			});
			first = false;
		} else {
			await Filesystem.appendFile({
				path: cachePath,
				data: part,
				directory: Directory.Cache
			});
		}
		offset = end;
	}
}

async function uriFromFilesystemPath(path: string, directory: Directory): Promise<string> {
	const { uri } = await Filesystem.getUri({ path, directory });
	return normalizeFileUri(uri);
}

function normalizeFileUri(uri: string): string {
	if (uri.startsWith('file://')) return uri;
	if (uri.startsWith('/')) return `file://${uri}`;
	if (Capacitor.getPlatform() === 'android' && !uri.includes('://')) {
		return `file://${uri.startsWith('/') ? uri : `/${uri}`}`;
	}
	return uri;
}

function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary);
}

function now(): number {
	return typeof performance !== 'undefined' ? performance.now() : Date.now();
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

function plog(...args: unknown[]) {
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
