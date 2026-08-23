import { Capacitor } from '@capacitor/core';
import { ScopedStorage, type FolderRef } from '@daniele-rolli/capacitor-scoped-storage';
import { parseBlob } from 'music-metadata';
import {
	ensureDb,
	nowIso,
	uid,
	upsertAlbum,
	upsertArtist,
	upsertTrack,
	deleteTracksNotInFolder,
	listTracks,
	listArtworkKeys,
	setTrackStats
} from '#lib/tool/db/repository';
import { AUDIO_EXTENSIONS, type TrackRow } from '#lib/tool/db/types';
import {
	cacheArtworkFromPicture,
	hasArtworkUrl,
	rehydrateArtworkCache
} from '#lib/tool/library/artwork';
import { getPersistedFolder, toScopedFolderRef, type PickedFolder } from '#lib/tool/library/folder';

export type ScanProgress = {
	phase: 'listing' | 'parsing' | 'done' | 'error';
	current: number;
	total: number;
	fileName?: string;
	message?: string;
};

type ListedAudio = {
	relativePath: string;
	fileName: string;
	uri: string | null;
	size: number | null;
};

type ScopedDirEntry = {
	name: string;
	uri?: string;
	type?: string;
	isDir?: boolean;
	size?: number | null;
};

function extOf(name: string): string {
	const i = name.lastIndexOf('.');
	return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

function titleFromFileName(fileName: string): string {
	const base = fileName.replace(/\.[^.]+$/, '');
	return base.replace(/[_-]+/g, ' ').trim() || fileName;
}

function entryIsDir(e: ScopedDirEntry): boolean {
	if (typeof e.isDir === 'boolean') return e.isDir;
	return e.type === 'directory';
}

function base64ToBlob(b64: string, mime = 'application/octet-stream'): Blob {
	const binary = atob(b64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)], {
		type: mime
	});
}

async function readNativeBlob(
	folder: FolderRef,
	relativePath: string,
	fileUri: string | null
): Promise<Blob | null> {
	if (fileUri) {
		try {
			const src = Capacitor.convertFileSrc(fileUri);
			const res = await fetch(src);
			if (res.ok) return await res.blob();
		} catch {
			/* fall through to ScopedStorage */
		}
	}
	try {
		const { data } = await ScopedStorage.readFile({
			folder,
			path: relativePath,
			encoding: 'base64'
		});
		if (!data) return null;
		return base64ToBlob(data, `audio/${extOf(relativePath) || 'mpeg'}`);
	} catch {
		return null;
	}
}

async function listScopedAudioFiles(
	folder: FolderRef,
	relPath: string,
	onProgress?: (p: ScanProgress) => void
): Promise<ListedAudio[]> {
	const out: ListedAudio[] = [];
	const opts = relPath
		? { folder, path: relPath }
		: { folder };
	const { entries } = await ScopedStorage.readdir(opts);
	const list = (entries || []) as ScopedDirEntry[];

	for (const entry of list) {
		if (!entry.name || entry.name.startsWith('.')) continue;
		const childRel = relPath ? `${relPath}/${entry.name}` : entry.name;
		if (entryIsDir(entry)) {
			onProgress?.({
				phase: 'listing',
				current: out.length,
				total: out.length,
				fileName: childRel,
				message: `Listing ${childRel}`
			});
			const nested = await listScopedAudioFiles(folder, childRel, onProgress);
			out.push(...nested);
		} else if (AUDIO_EXTENSIONS.has(extOf(entry.name))) {
			out.push({
				relativePath: childRel,
				fileName: entry.name,
				uri: entry.uri ?? null,
				size: entry.size ?? null
			});
		}
	}
	return out;
}

type ParsedTags = {
	title: string;
	artistName: string | null;
	albumName: string | null;
	albumArtist: string | null;
	genre: string | null;
	year: number | null;
	trackNo: number | null;
	discNo: number | null;
	duration: number | null;
	bitrate: number | null;
	sampleRate: number | null;
	artworkKey: string | null;
	replayGainTrack: number | null;
	replayGainAlbum: number | null;
};

async function parseTagsFromBlob(blob: Blob | null, fileName: string, uriKey: string): Promise<ParsedTags> {
	const tags: ParsedTags = {
		title: titleFromFileName(fileName),
		artistName: null,
		albumName: null,
		albumArtist: null,
		genre: null,
		year: null,
		trackNo: null,
		discNo: null,
		duration: null,
		bitrate: null,
		sampleRate: null,
		artworkKey: null,
		replayGainTrack: null,
		replayGainAlbum: null
	};
	if (!blob) return tags;
	try {
		const meta = await parseBlob(blob);
		const c = meta.common;
		tags.title = c.title || tags.title;
		tags.artistName = c.artist || c.artists?.[0] || null;
		tags.albumName = c.album || null;
		tags.albumArtist = c.albumartist || null;
		tags.genre = c.genre?.[0] || null;
		tags.year = c.year ?? null;
		tags.trackNo = c.track?.no ?? null;
		tags.discNo = c.disk?.no ?? null;
		tags.duration = meta.format.duration ?? null;
		tags.bitrate = meta.format.bitrate ? Math.round(meta.format.bitrate) : null;
		tags.sampleRate = meta.format.sampleRate ?? null;
		if (c.picture?.[0]) {
			tags.artworkKey = await cacheArtworkFromPicture(c.picture[0], uriKey);
		}
		const rg = c.replaygain_track_gain;
		if (rg && typeof rg.dB === 'number') tags.replayGainTrack = rg.dB;
		const rga = c.replaygain_album_gain;
		if (rga && typeof rga.dB === 'number') tags.replayGainAlbum = rga.dB;
	} catch {
		/* filename fallback */
	}
	return tags;
}

async function upsertIndexedTrack(opts: {
	folderId: string;
	uri: string;
	relativePath: string;
	fileName: string;
	fileSize: number | null;
	tags: ParsedTags;
}): Promise<void> {
	const { folderId, uri, relativePath, fileName, fileSize, tags } = opts;
	let albumId: string | null = null;
	if (tags.albumName) {
		albumId = uid('alb');
		await upsertAlbum({
			id: albumId,
			name: tags.albumName,
			artistName: tags.albumArtist || tags.artistName,
			year: tags.year,
			artworkKey: tags.artworkKey
		});
	}
	if (tags.artistName) {
		await upsertArtist({
			id: uid('art'),
			name: tags.artistName,
			sortName: tags.artistName.toLowerCase(),
			artworkKey: null
		});
	}

	const track: TrackRow = {
		id: uid('trk'),
		folderId,
		uri,
		relativePath,
		fileName,
		title: tags.title,
		albumId,
		albumName: tags.albumName,
		artistName: tags.artistName,
		albumArtist: tags.albumArtist,
		genre: tags.genre,
		year: tags.year,
		trackNo: tags.trackNo,
		discNo: tags.discNo,
		duration: tags.duration,
		bitrate: tags.bitrate,
		sampleRate: tags.sampleRate,
		format: extOf(fileName),
		fileSize,
		hash: null,
		replayGainTrack: tags.replayGainTrack,
		replayGainAlbum: tags.replayGainAlbum,
		artworkKey: tags.artworkKey,
		playCount: 0,
		lastPlayedAt: null,
		rating: 0,
		favorite: false,
		pinned: false,
		pinPath: null,
		createdAt: nowIso(),
		updatedAt: nowIso()
	};
	await upsertTrack(track);
}

export async function scanWebFiles(
	files: File[],
	folderId: string,
	onProgress?: (p: ScanProgress) => void
): Promise<number> {
	await ensureDb();
	const audio = files.filter((f) => AUDIO_EXTENSIONS.has(extOf(f.name)));
	const keep = new Set<string>();
	let n = 0;
	onProgress?.({ phase: 'listing', current: 0, total: audio.length });

	for (let i = 0; i < audio.length; i++) {
		const file = audio[i];
		onProgress?.({
			phase: 'parsing',
			current: i + 1,
			total: audio.length,
			fileName: file.name
		});
		const relativePath = file.webkitRelativePath || file.name;
		const uri = `web:${relativePath}`;
		keep.add(uri);

		const tags = await parseTagsFromBlob(file, file.name, uri);
		const objectUrl = URL.createObjectURL(file);
		await upsertIndexedTrack({
			folderId,
			uri,
			relativePath,
			fileName: file.name,
			fileSize: file.size,
			tags
		});
		registerWebBlob(uri, objectUrl, file);
		n += 1;
	}

	await deleteTracksNotInFolder(folderId, keep);
	onProgress?.({
		phase: 'done',
		current: n,
		total: audio.length,
		message: n === 0 ? 'No audio tracks found in the selected files.' : `Indexed ${n} tracks.`
	});
	return n;
}

const webBlobMap = new Map<string, { objectUrl: string; file: File }>();

export function registerWebBlob(uri: string, objectUrl: string, file: File) {
	webBlobMap.set(uri, { objectUrl, file });
}

/**
 * WebView / HTMLAudio / fetch URL for a stored track URI.
 * Web: blob object URLs from folder pick. Native WebView: Capacitor bridge URLs.
 * Do NOT pass this to Capgo NativeAudio (needs raw file:// — see ensureNativePlayableUri).
 */
export function resolvePlayableUrl(uri: string): string {
	const hit = webBlobMap.get(uri);
	if (hit) return hit.objectUrl;
	if (
		Capacitor.isNativePlatform() &&
		(uri.startsWith('file://') || uri.startsWith('content://') || uri.startsWith('/'))
	) {
		return Capacitor.convertFileSrc(uri);
	}
	return uri;
}

async function resolveNativeFileUri(
	folder: FolderRef,
	item: ListedAudio
): Promise<string> {
	if (item.uri) return item.uri;
	try {
		const { uri } = await ScopedStorage.getUriForPath({
			folder,
			path: item.relativePath
		});
		if (uri) return uri;
	} catch {
		/* */
	}
	return item.relativePath;
}

export async function scanNativeFolder(
	picked: PickedFolder,
	folderId: string,
	onProgress?: (p: ScanProgress) => void
): Promise<number> {
	await ensureDb();
	const folder = toScopedFolderRef(picked);

	onProgress?.({ phase: 'listing', current: 0, total: 0, message: 'Listing audio files…' });

	let listed: ListedAudio[];
	try {
		listed = await listScopedAudioFiles(folder, '', onProgress);
	} catch (e) {
		const message =
			e instanceof Error
				? e.message
				: 'Could not read the music folder. Pick the folder again.';
		onProgress?.({ phase: 'error', current: 0, total: 0, message });
		throw new Error(message);
	}

	onProgress?.({
		phase: 'listing',
		current: 0,
		total: listed.length,
		message: listed.length ? `Found ${listed.length} audio files` : 'No audio files found'
	});

	const keep = new Set<string>();
	let n = 0;

	for (let i = 0; i < listed.length; i++) {
		const item = listed[i];
		onProgress?.({
			phase: 'parsing',
			current: i + 1,
			total: listed.length,
			fileName: item.fileName
		});

		const playUri = await resolveNativeFileUri(folder, item);
		keep.add(playUri);

		const blob = await readNativeBlob(folder, item.relativePath, item.uri || playUri);
		const tags = await parseTagsFromBlob(blob, item.fileName, playUri);

		await upsertIndexedTrack({
			folderId,
			uri: playUri,
			relativePath: item.relativePath,
			fileName: item.fileName,
			fileSize: item.size,
			tags
		});
		n += 1;
	}

	await deleteTracksNotInFolder(folderId, keep);
	onProgress?.({
		phase: n === 0 ? 'error' : 'done',
		current: n,
		total: listed.length,
		message:
			n === 0
				? 'No audio tracks found in that folder (mp3, flac, wav, m4a, ogg, …).'
				: `Indexed ${n} tracks.`
	});
	return n;
}

export async function scanLibrary(
	folderId: string,
	onProgress?: (p: ScanProgress) => void
): Promise<number> {
	const webFiles = (window as unknown as { __menziesWebFiles?: File[] }).__menziesWebFiles;
	if (webFiles?.length) {
		return scanWebFiles(webFiles, folderId, onProgress);
	}

	if (Capacitor.isNativePlatform()) {
		const picked = await getPersistedFolder();
		if (!picked?.uri) {
			onProgress?.({
				phase: 'error',
				current: 0,
				total: 0,
				message: 'No music folder selected. Choose a folder first.'
			});
			return 0;
		}
		return scanNativeFolder(picked, folderId, onProgress);
	}

	onProgress?.({
		phase: 'error',
		current: 0,
		total: 0,
		message: 'No files available. Pick a music folder first.'
	});
	return 0;
}

async function readTrackBlobForArt(track: TrackRow): Promise<Blob | null> {
	if (track.uri.startsWith('web:')) {
		const hit = webBlobMap.get(track.uri);
		return hit?.file ?? null;
	}
	if (!Capacitor.isNativePlatform()) return null;
	const picked = await getPersistedFolder();
	if (!picked?.uri) return null;
	const folder = toScopedFolderRef(picked);
	return readNativeBlob(folder, track.relativePath, track.uri || null);
}

/**
 * Re-extract embedded art for tracks whose artworkKey has no display URL yet
 * (upgrade from blob-only cache, or missing durable files). Lighter than a full rescan:
 * does not re-list the folder or rewrite non-art metadata.
 */
export async function repairMissingArtwork(
	onProgress?: (p: ScanProgress) => void
): Promise<{ fixed: number; skipped: number; failed: number }> {
	await ensureDb();
	const tracks = await listTracks();
	const need = tracks.filter((t) => t.artworkKey && !hasArtworkUrl(t.artworkKey));
	let fixed = 0;
	let skipped = 0;
	let failed = 0;

	onProgress?.({
		phase: 'parsing',
		current: 0,
		total: need.length,
		message: need.length
			? `Restoring artwork for ${need.length} tracks…`
			: 'Artwork cache already warm'
	});

	if (!need.length) {
		onProgress?.({
			phase: 'done',
			current: 0,
			total: 0,
			message: 'Artwork cache already warm'
		});
		return { fixed: 0, skipped: tracks.length, failed: 0 };
	}

	for (let i = 0; i < need.length; i++) {
		const track = need[i];
		onProgress?.({
			phase: 'parsing',
			current: i + 1,
			total: need.length,
			fileName: track.fileName,
			message: `Restoring art ${i + 1}/${need.length}`
		});
		try {
			const blob = await readTrackBlobForArt(track);
			if (!blob) {
				failed += 1;
				continue;
			}
			const tags = await parseTagsFromBlob(blob, track.fileName, track.uri);
			if (!tags.artworkKey) {
				failed += 1;
				continue;
			}
			if (tags.artworkKey !== track.artworkKey) {
				await setTrackStats(track.id, { artworkKey: tags.artworkKey });
			}
			fixed += 1;
		} catch {
			failed += 1;
		}
	}

	skipped = tracks.length - need.length;
	console.info(
		'[menzies-library] repair artwork ' +
			JSON.stringify({ fixed, skipped, failed, need: need.length })
	);
	onProgress?.({
		phase: 'done',
		current: fixed,
		total: need.length,
		message: `Restored artwork for ${fixed} tracks.`
	});
	return { fixed, skipped, failed };
}

/**
 * Foreground / cold-start path: rehydrate durable URLs, then repair any still-missing keys.
 */
export async function refreshArtworkOnResume(): Promise<{
	restored: number;
	repaired: number;
	missing: number;
}> {
	await ensureDb();
	const keys = await listArtworkKeys();
	const { restored, missing } = await rehydrateArtworkCache(keys);
	if (missing <= 0) {
		return { restored, repaired: 0, missing: 0 };
	}
	const { fixed } = await repairMissingArtwork();
	const after = await rehydrateArtworkCache(keys);
	return {
		restored: after.restored,
		repaired: fixed,
		missing: after.missing
	};
}
