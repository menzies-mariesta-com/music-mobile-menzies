/**
 * Local library repository: localStorage JSON for web/dev, same API for native.
 * Native SQLite sync can replace the adapter later without UI changes.
 */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import {
	DEFAULT_SETTINGS,
	type AlbumRow,
	type AppSettings,
	type ArtistRow,
	type FolderRow,
	type LyricsRow,
	type PlayHistoryRow,
	type PlaylistRow,
	type PlaylistTrackRow,
	type QueueSnapshot,
	type ScrobbleRow,
	type SmartPlaylistRule,
	type TrackRow
} from './types';

const STORAGE_KEY = 'menzies-music-library-v1';

type LibraryDump = {
	folders: FolderRow[];
	tracks: TrackRow[];
	artists: ArtistRow[];
	albums: AlbumRow[];
	playlists: PlaylistRow[];
	playlistTracks: PlaylistTrackRow[];
	smartRules: SmartPlaylistRule[];
	lyrics: LyricsRow[];
	history: PlayHistoryRow[];
	scrobbleQueue: ScrobbleRow[];
	queue: QueueSnapshot | null;
	settings: AppSettings;
};

function emptyDump(): LibraryDump {
	return {
		folders: [],
		tracks: [],
		artists: [],
		albums: [],
		playlists: [],
		playlistTracks: [],
		smartRules: [],
		lyrics: [],
		history: [],
		scrobbleQueue: [],
		queue: null,
		settings: { ...DEFAULT_SETTINGS }
	};
}

let cache: LibraryDump | null = null;
let ready = false;

async function load(): Promise<LibraryDump> {
	if (cache) return cache;
	try {
		if (Capacitor.isNativePlatform()) {
			const { value } = await Preferences.get({ key: STORAGE_KEY });
			if (value) {
				cache = { ...emptyDump(), ...JSON.parse(value) };
				return cache!;
			}
		} else if (typeof localStorage !== 'undefined') {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				cache = { ...emptyDump(), ...JSON.parse(raw) };
				return cache!;
			}
		}
	} catch {
		/* corrupt: reset */
	}
	cache = emptyDump();
	return cache;
}

async function persist(): Promise<void> {
	if (!cache) return;
	const raw = JSON.stringify(cache);
	try {
		if (Capacitor.isNativePlatform()) {
			await Preferences.set({ key: STORAGE_KEY, value: raw });
		} else if (typeof localStorage !== 'undefined') {
			localStorage.setItem(STORAGE_KEY, raw);
		}
	} catch {
		/* quota */
	}
}

export function uid(prefix = 'id'): string {
	return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function nowIso(): string {
	return new Date().toISOString();
}

export async function ensureDb(): Promise<LibraryDump> {
	const dump = await load();
	ready = true;
	return dump;
}

export function isDbReady(): boolean {
	return ready;
}

export async function getSettings(): Promise<AppSettings> {
	const d = await ensureDb();
	return { ...d.settings };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
	const d = await ensureDb();
	d.settings = { ...d.settings, ...patch };
	await persist();
	return { ...d.settings };
}

export async function upsertFolder(folder: FolderRow): Promise<void> {
	const d = await ensureDb();
	const i = d.folders.findIndex((f) => f.id === folder.id);
	if (i >= 0) d.folders[i] = folder;
	else d.folders.push(folder);
	await persist();
}

export async function listFolders(): Promise<FolderRow[]> {
	return (await ensureDb()).folders.slice();
}

export async function upsertTrack(track: TrackRow): Promise<void> {
	const d = await ensureDb();
	const i = d.tracks.findIndex((t) => t.id === track.id || t.uri === track.uri);
	if (i >= 0) d.tracks[i] = { ...d.tracks[i], ...track, id: d.tracks[i].id };
	else d.tracks.push(track);
	await persist();
}

export async function upsertTracks(tracks: TrackRow[]): Promise<void> {
	for (const t of tracks) await upsertTrack(t);
}

export async function getTrack(id: string): Promise<TrackRow | null> {
	return (await ensureDb()).tracks.find((t) => t.id === id) ?? null;
}

export async function listTracks(): Promise<TrackRow[]> {
	return (await ensureDb()).tracks.slice().sort((a, b) => a.title.localeCompare(b.title));
}

export async function findTrackByUri(uri: string): Promise<TrackRow | null> {
	return (await ensureDb()).tracks.find((t) => t.uri === uri) ?? null;
}

export async function deleteTracksNotInFolder(folderId: string, keepUris: Set<string>): Promise<number> {
	const d = await ensureDb();
	const before = d.tracks.length;
	d.tracks = d.tracks.filter((t) => t.folderId !== folderId || keepUris.has(t.uri));
	await persist();
	return before - d.tracks.length;
}

export async function upsertArtist(artist: ArtistRow): Promise<void> {
	const d = await ensureDb();
	const i = d.artists.findIndex((a) => a.id === artist.id || a.name === artist.name);
	if (i >= 0) d.artists[i] = { ...d.artists[i], ...artist, id: d.artists[i].id };
	else d.artists.push(artist);
	await persist();
}

export async function listArtists(): Promise<ArtistRow[]> {
	return (await ensureDb()).artists.slice().sort((a, b) => a.sortName.localeCompare(b.sortName));
}

export async function upsertAlbum(album: AlbumRow): Promise<void> {
	const d = await ensureDb();
	const i = d.albums.findIndex(
		(a) => a.id === album.id || (a.name === album.name && a.artistName === album.artistName)
	);
	if (i >= 0) d.albums[i] = { ...d.albums[i], ...album, id: d.albums[i].id };
	else d.albums.push(album);
	await persist();
}

export async function listAlbums(): Promise<AlbumRow[]> {
	return (await ensureDb()).albums.slice().sort((a, b) => a.name.localeCompare(b.name));
}

/** Distinct artwork cache keys referenced by tracks and albums. */
export async function listArtworkKeys(): Promise<string[]> {
	const d = await ensureDb();
	const keys = new Set<string>();
	for (const t of d.tracks) {
		if (t.artworkKey) keys.add(t.artworkKey);
	}
	for (const a of d.albums) {
		if (a.artworkKey) keys.add(a.artworkKey);
	}
	return [...keys];
}

export async function getAlbum(id: string): Promise<AlbumRow | null> {
	return (await ensureDb()).albums.find((a) => a.id === id) ?? null;
}

export async function tracksForAlbum(albumId: string): Promise<TrackRow[]> {
	return (await ensureDb()).tracks
		.filter((t) => t.albumId === albumId)
		.sort((a, b) => (a.discNo ?? 0) - (b.discNo ?? 0) || (a.trackNo ?? 0) - (b.trackNo ?? 0));
}

export async function tracksForArtist(name: string): Promise<TrackRow[]> {
	const n = name.toLowerCase();
	return (await ensureDb()).tracks.filter(
		(t) => t.artistName?.toLowerCase() === n || t.albumArtist?.toLowerCase() === n
	);
}

export async function listGenres(): Promise<{ genre: string; count: number }[]> {
	const map = new Map<string, number>();
	for (const t of (await ensureDb()).tracks) {
		const g = t.genre?.trim() || 'Unknown';
		map.set(g, (map.get(g) ?? 0) + 1);
	}
	return [...map.entries()].map(([genre, count]) => ({ genre, count })).sort((a, b) => a.genre.localeCompare(b.genre));
}

export async function listYears(): Promise<{ year: number; count: number }[]> {
	const map = new Map<number, number>();
	for (const t of (await ensureDb()).tracks) {
		if (t.year == null) continue;
		map.set(t.year, (map.get(t.year) ?? 0) + 1);
	}
	return [...map.entries()]
		.map(([year, count]) => ({ year, count }))
		.sort((a, b) => b.year - a.year);
}

export async function searchAll(q: string): Promise<{
	tracks: TrackRow[];
	albums: AlbumRow[];
	artists: ArtistRow[];
	playlists: PlaylistRow[];
}> {
	const needle = q.trim().toLowerCase();
	const d = await ensureDb();
	if (!needle) return { tracks: [], albums: [], artists: [], playlists: [] };
	return {
		tracks: d.tracks.filter(
			(t) =>
				t.title.toLowerCase().includes(needle) ||
				t.artistName?.toLowerCase().includes(needle) ||
				t.albumName?.toLowerCase().includes(needle)
		),
		albums: d.albums.filter(
			(a) => a.name.toLowerCase().includes(needle) || a.artistName?.toLowerCase().includes(needle)
		),
		artists: d.artists.filter((a) => a.name.toLowerCase().includes(needle)),
		playlists: d.playlists.filter((p) => p.name.toLowerCase().includes(needle))
	};
}

export async function setTrackStats(
	trackId: string,
	patch: Partial<Pick<TrackRow, 'playCount' | 'lastPlayedAt' | 'rating' | 'favorite' | 'pinned' | 'pinPath' | 'artworkKey' | 'title' | 'artistName' | 'albumName' | 'genre' | 'year'>>
): Promise<void> {
	const d = await ensureDb();
	const t = d.tracks.find((x) => x.id === trackId);
	if (!t) return;
	Object.assign(t, patch, { updatedAt: nowIso() });
	await persist();
}

export async function recordPlay(trackId: string, durationHeard?: number): Promise<void> {
	const d = await ensureDb();
	const t = d.tracks.find((x) => x.id === trackId);
	if (t) {
		t.playCount += 1;
		t.lastPlayedAt = nowIso();
		t.updatedAt = t.lastPlayedAt;
	}
	d.history.unshift({
		id: uid('hist'),
		trackId,
		playedAt: nowIso(),
		durationHeard: durationHeard ?? null
	});
	d.history = d.history.slice(0, 500);
	await persist();
}

export async function listHistory(limit = 50): Promise<PlayHistoryRow[]> {
	return (await ensureDb()).history.slice(0, limit);
}

export async function listPlaylists(): Promise<PlaylistRow[]> {
	return (await ensureDb()).playlists.slice().sort((a, b) => a.name.localeCompare(b.name));
}

export async function getPlaylist(id: string): Promise<PlaylistRow | null> {
	return (await ensureDb()).playlists.find((p) => p.id === id) ?? null;
}

export async function createPlaylist(
	name: string,
	kind: PlaylistRow['kind'] = 'manual',
	parentId: string | null = null
): Promise<PlaylistRow> {
	const d = await ensureDb();
	const row: PlaylistRow = {
		id: uid('pl'),
		name,
		kind,
		parentId,
		description: null,
		artworkKey: null,
		createdAt: nowIso(),
		updatedAt: nowIso()
	};
	d.playlists.push(row);
	await persist();
	return row;
}

export async function deletePlaylist(id: string): Promise<void> {
	const d = await ensureDb();
	d.playlists = d.playlists.filter((p) => p.id !== id);
	d.playlistTracks = d.playlistTracks.filter((pt) => pt.playlistId !== id);
	d.smartRules = d.smartRules.filter((r) => r.playlistId !== id);
	await persist();
}

export async function addToPlaylist(playlistId: string, trackId: string): Promise<void> {
	const d = await ensureDb();
	if (d.playlistTracks.some((pt) => pt.playlistId === playlistId && pt.trackId === trackId)) return;
	const pos = d.playlistTracks.filter((pt) => pt.playlistId === playlistId).length;
	d.playlistTracks.push({ playlistId, trackId, position: pos });
	const pl = d.playlists.find((p) => p.id === playlistId);
	if (pl) pl.updatedAt = nowIso();
	await persist();
}

export async function playlistTracks(playlistId: string): Promise<TrackRow[]> {
	const d = await ensureDb();
	const pts = d.playlistTracks
		.filter((pt) => pt.playlistId === playlistId)
		.sort((a, b) => a.position - b.position);
	return pts.map((pt) => d.tracks.find((t) => t.id === pt.trackId)).filter(Boolean) as TrackRow[];
}

export async function setSmartRules(playlistId: string, rules: Omit<SmartPlaylistRule, 'id' | 'playlistId'>[]): Promise<void> {
	const d = await ensureDb();
	d.smartRules = d.smartRules.filter((r) => r.playlistId !== playlistId);
	for (const r of rules) {
		d.smartRules.push({ ...r, id: uid('rule'), playlistId });
	}
	await persist();
}

export async function getSmartRules(playlistId: string): Promise<SmartPlaylistRule[]> {
	return (await ensureDb()).smartRules.filter((r) => r.playlistId === playlistId);
}

export async function evaluateSmartPlaylist(playlistId: string): Promise<TrackRow[]> {
	const d = await ensureDb();
	const rules = d.smartRules.filter((r) => r.playlistId === playlistId);
	if (!rules.length) return [];
	return d.tracks.filter((t) => rules.every((rule) => matchRule(t, rule)));
}

function matchRule(t: TrackRow, rule: SmartPlaylistRule): boolean {
	const v = rule.value;
	switch (rule.field) {
		case 'genre':
			return compareStr(t.genre ?? '', rule.op, v);
		case 'artist':
			return compareStr(t.artistName ?? '', rule.op, v);
		case 'album':
			return compareStr(t.albumName ?? '', rule.op, v);
		case 'year':
			return compareNum(t.year ?? 0, rule.op, Number(v));
		case 'rating':
			return compareNum(t.rating, rule.op, Number(v));
		case 'playCount':
			return compareNum(t.playCount, rule.op, Number(v));
		case 'favorite':
			return rule.op === 'eq' ? t.favorite === (v === 'true') : t.favorite !== (v === 'true');
		case 'lastPlayed': {
			const ts = t.lastPlayedAt ? Date.parse(t.lastPlayedAt) : 0;
			const target = Date.parse(v);
			return compareNum(ts, rule.op, target);
		}
		default:
			return true;
	}
}

function compareStr(a: string, op: SmartPlaylistRule['op'], b: string): boolean {
	const al = a.toLowerCase();
	const bl = b.toLowerCase();
	if (op === 'eq') return al === bl;
	if (op === 'neq') return al !== bl;
	if (op === 'contains') return al.includes(bl);
	return false;
}

function compareNum(a: number, op: SmartPlaylistRule['op'], b: number): boolean {
	if (op === 'eq') return a === b;
	if (op === 'neq') return a !== b;
	if (op === 'gt' || op === 'after') return a > b;
	if (op === 'gte') return a >= b;
	if (op === 'lt' || op === 'before') return a < b;
	if (op === 'lte') return a <= b;
	return false;
}

export async function upsertLyrics(row: LyricsRow): Promise<void> {
	const d = await ensureDb();
	const i = d.lyrics.findIndex((l) => l.trackId === row.trackId);
	if (i >= 0) d.lyrics[i] = row;
	else d.lyrics.push(row);
	await persist();
}

export async function getLyrics(trackId: string): Promise<LyricsRow | null> {
	return (await ensureDb()).lyrics.find((l) => l.trackId === trackId) ?? null;
}

export async function saveQueueSnapshot(snap: QueueSnapshot): Promise<void> {
	const d = await ensureDb();
	d.queue = snap;
	await persist();
}

export async function loadQueueSnapshot(): Promise<QueueSnapshot | null> {
	return (await ensureDb()).queue;
}

export async function enqueueScrobble(row: Omit<ScrobbleRow, 'id' | 'createdAt' | 'attempts'>): Promise<void> {
	const d = await ensureDb();
	d.scrobbleQueue.push({
		...row,
		id: uid('scrob'),
		createdAt: nowIso(),
		attempts: 0
	});
	await persist();
}

export async function listScrobbleQueue(): Promise<ScrobbleRow[]> {
	return (await ensureDb()).scrobbleQueue.slice();
}

export async function removeScrobble(id: string): Promise<void> {
	const d = await ensureDb();
	d.scrobbleQueue = d.scrobbleQueue.filter((s) => s.id !== id);
	await persist();
}

export async function recentTracks(limit = 20): Promise<TrackRow[]> {
	return (await ensureDb()).tracks
		.filter((t) => t.lastPlayedAt)
		.sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
		.slice(0, limit);
}

export async function topTracks(limit = 20): Promise<TrackRow[]> {
	return (await ensureDb()).tracks
		.slice()
		.sort((a, b) => b.playCount - a.playCount || a.title.localeCompare(b.title))
		.slice(0, limit);
}

export async function favoriteTracks(): Promise<TrackRow[]> {
	return (await ensureDb()).tracks.filter((t) => t.favorite);
}

export async function folderTree(): Promise<{ path: string; count: number }[]> {
	const map = new Map<string, number>();
	for (const t of (await ensureDb()).tracks) {
		const parts = t.relativePath.split('/');
		const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
		map.set(dir, (map.get(dir) ?? 0) + 1);
	}
	return [...map.entries()].map(([path, count]) => ({ path, count })).sort((a, b) => a.path.localeCompare(b.path));
}
