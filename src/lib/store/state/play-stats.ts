import { writable } from 'svelte/store';
import { recentTracks, topTracks, favoriteTracks } from '#lib/tool/db/repository';
import type { TrackRow } from '#lib/tool/db/types';

/** Live recently played (by lastPlayedAt). Refreshed after each recorded play. */
export const recentPlayed = writable<TrackRow[]>([]);

/** Live most played with playCount > 0. */
export const mostPlayed = writable<TrackRow[]>([]);

/** Favorites snapshot (refreshed with play stats). */
export const favoritePlayed = writable<TrackRow[]>([]);

let refreshGen = 0;

/** Reload recent / most-played / favorites from the DB into reactive stores. */
export async function refreshPlayStats(limit = 12): Promise<void> {
	const gen = ++refreshGen;
	const [recent, top, favs] = await Promise.all([
		recentTracks(limit),
		topTracks(limit),
		favoriteTracks()
	]);
	if (gen !== refreshGen) return;
	recentPlayed.set(recent);
	mostPlayed.set(top.filter((t) => t.playCount > 0));
	favoritePlayed.set(favs);
}
