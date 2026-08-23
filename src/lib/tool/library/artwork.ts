/**
 * Library artwork cache: durable files under app Data + convertFileSrc URLs.
 * Never rely on ephemeral blob: URLs alone for library display (they die after
 * WebView background / process recreate). Manual rescan only refilled memory before.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { writable } from 'svelte/store';
import { PATHS } from '#lib/tool/paths';

const LOG = '[menzies-library]';
const META_PREFIX = 'menzies-art-meta:';

/** Bumped when the URL map changes so UI `$derived` can refresh covers. */
export const artworkTick = writable(0);

type ArtMeta = {
	mime: string;
	/** Relative path under Directory.Data, or empty when remote-only. */
	path: string;
	/** HTTPS (or other durable) URL when not a local file. */
	remoteUrl?: string;
};

const urlByKey = new Map<string, string>();

function alog(...args: unknown[]) {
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

function bump() {
	artworkTick.update((n) => n + 1);
}

function keyFor(source: string): string {
	let h = 0;
	for (let i = 0; i < source.length; i++) h = (Math.imul(31, h) + source.charCodeAt(i)) | 0;
	return `art_${Math.abs(h)}`;
}

function extForMime(mime: string): string {
	const m = mime.toLowerCase();
	if (m.includes('png')) return 'png';
	if (m.includes('webp')) return 'webp';
	if (m.includes('gif')) return 'gif';
	return 'jpg';
}

function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
	const binary = atob(b64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function normalizeFileUri(uri: string): string {
	if (uri.startsWith('file://')) return uri;
	if (uri.startsWith('/')) return `file://${uri}`;
	if (Capacitor.getPlatform() === 'android' && !uri.includes('://')) {
		return `file://${uri.startsWith('/') ? uri : `/${uri}`}`;
	}
	return uri;
}

function readMeta(key: string): ArtMeta | null {
	try {
		const raw = localStorage.getItem(`${META_PREFIX}${key}`);
		if (!raw) return null;
		return JSON.parse(raw) as ArtMeta;
	} catch {
		return null;
	}
}

function writeMeta(key: string, meta: ArtMeta) {
	try {
		localStorage.setItem(`${META_PREFIX}${key}`, JSON.stringify(meta));
	} catch {
		/* quota */
	}
}

function setUrl(key: string, url: string) {
	const prev = urlByKey.get(key);
	if (prev && prev.startsWith('blob:') && prev !== url) {
		try {
			URL.revokeObjectURL(prev);
		} catch {
			/* */
		}
	}
	urlByKey.set(key, url);
}

async function ensureArtDir() {
	try {
		await Filesystem.mkdir({
			path: PATHS.artwork,
			directory: Directory.Data,
			recursive: true
		});
	} catch (e) {
		const msg = (e instanceof Error ? e.message : String(e)).toLowerCase();
		if (!msg.includes('exist')) throw e;
	}
}

/**
 * Build a WebView-displayable URL for a file already under Directory.Data.
 * Native: convertFileSrc(file://). Web: blob from readFile (survives restart via disk).
 */
async function displayUrlForFile(relativePath: string, mime: string): Promise<string> {
	const { uri } = await Filesystem.getUri({ path: relativePath, directory: Directory.Data });
	if (Capacitor.isNativePlatform()) {
		return Capacitor.convertFileSrc(normalizeFileUri(uri));
	}
	const { data } = await Filesystem.readFile({
		path: relativePath,
		directory: Directory.Data
	});
	let bytes: Uint8Array;
	if (typeof data === 'string') {
		bytes = base64ToBytes(data);
	} else if (data && typeof (data as Blob).arrayBuffer === 'function') {
		bytes = new Uint8Array(await (data as Blob).arrayBuffer());
	} else {
		bytes = new Uint8Array(data as unknown as ArrayBuffer);
	}
	const copy = Uint8Array.from(bytes);
	return URL.createObjectURL(new Blob([copy], { type: mime || 'image/jpeg' }));
}

/** Relative path under Directory.Data for Capgo file:// notifications. */
export function getArtworkDiskPath(key: string | null | undefined): string | null {
	if (!key) return null;
	const meta = readMeta(key);
	if (meta?.path) return meta.path;
	return null;
}

/** Absolute file:// URI Capgo BitmapFactory can decode (not convertFileSrc). */
export async function getArtworkNativeFileUri(
	key: string | null | undefined
): Promise<string | null> {
	const relative = getArtworkDiskPath(key);
	if (!relative) return null;
	try {
		const { uri } = await Filesystem.getUri({ path: relative, directory: Directory.Data });
		return normalizeFileUri(uri);
	} catch {
		return null;
	}
}

export async function cacheArtworkFromPicture(
	picture: { data: Uint8Array | ArrayBufferLike; format?: string },
	sourceUri: string
): Promise<string> {
	const key = keyFor(sourceUri);
	const bytes =
		picture.data instanceof Uint8Array
			? picture.data
			: new Uint8Array(picture.data as ArrayBufferLike);
	const mime = picture.format || 'image/jpeg';
	const ext = extForMime(mime);
	const relative = `${PATHS.artwork}/${key}.${ext}`;
	const copy = Uint8Array.from(bytes);

	try {
		await ensureArtDir();
		await Filesystem.writeFile({
			path: relative,
			data: bytesToBase64(copy),
			directory: Directory.Data
		});
		const url = await displayUrlForFile(relative, mime);
		setUrl(key, url);
		writeMeta(key, { mime, path: relative });
		alog('cached artwork file', { key, relative, bytes: copy.byteLength });
		bump();
		return key;
	} catch (e) {
		alog('filesystem artwork write failed, blob fallback', e instanceof Error ? e.message : e);
		const blob = new Blob([copy], { type: mime });
		const url = URL.createObjectURL(blob);
		setUrl(key, url);
		writeMeta(key, { mime, path: '' });
		bump();
		return key;
	}
}

/**
 * Sync lookup for templates. Pass `tick` from `$artworkTick` so `$derived` refreshes
 * after rehydrate / cache writes.
 */
export function artworkUrl(key: string | null | undefined, tick?: number): string | null {
	void tick;
	if (!key) return null;
	return urlByKey.get(key) ?? null;
}

export function hasArtworkUrl(key: string | null | undefined): boolean {
	return Boolean(key && urlByKey.has(key));
}

/** Resolve one key from disk / remote meta into the URL map. */
export async function resolveArtworkUrl(key: string): Promise<string | null> {
	const hit = urlByKey.get(key);
	if (hit) return hit;

	const meta = readMeta(key);
	if (!meta) return null;

	if (meta.remoteUrl) {
		setUrl(key, meta.remoteUrl);
		return meta.remoteUrl;
	}
	if (!meta.path) return null;

	try {
		const url = await displayUrlForFile(meta.path, meta.mime || 'image/jpeg');
		setUrl(key, url);
		return url;
	} catch (e) {
		alog('resolve artwork failed', { key, err: e instanceof Error ? e.message : e });
		return null;
	}
}

export function listCachedArtworkMetaKeys(): string[] {
	const keys: string[] = [];
	if (typeof localStorage === 'undefined') return keys;
	for (let i = 0; i < localStorage.length; i++) {
		const k = localStorage.key(i);
		if (k?.startsWith(META_PREFIX)) keys.push(k.slice(META_PREFIX.length));
	}
	return keys;
}

/**
 * Rebuild in-memory display URLs from durable files / remote meta.
 * Call on cold start and when the app returns to the foreground.
 */
export async function rehydrateArtworkCache(
	keys?: string[]
): Promise<{ restored: number; missing: number }> {
	const toRestore = keys?.length ? keys : listCachedArtworkMetaKeys();
	let restored = 0;
	let missing = 0;
	for (const key of toRestore) {
		if (!key) {
			missing += 1;
			continue;
		}
		if (urlByKey.has(key)) {
			restored += 1;
			continue;
		}
		const url = await resolveArtworkUrl(key);
		if (url) restored += 1;
		else missing += 1;
	}
	if (restored > 0 || missing > 0) bump();
	alog('rehydrate artwork', { restored, missing, asked: toRestore.length });
	return { restored, missing };
}

export async function fetchOnlineArtwork(
	artist: string,
	album: string
): Promise<string | null> {
	try {
		const q = encodeURIComponent(`${album} ${artist}`);
		const res = await fetch(
			`https://itunes.apple.com/search?term=${q}&entity=album&limit=1`
		);
		if (!res.ok) return null;
		const data = (await res.json()) as { results?: { artworkUrl100?: string }[] };
		const art = data.results?.[0]?.artworkUrl100?.replace('100x100', '600x600');
		if (!art) return null;
		const key = keyFor(`online:${artist}:${album}`);
		setUrl(key, art);
		writeMeta(key, { mime: 'image/jpeg', path: '', remoteUrl: art });
		bump();
		return key;
	} catch {
		return null;
	}
}
