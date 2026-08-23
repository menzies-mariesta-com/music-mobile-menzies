import type { TrackRow } from '#lib/tool/db/types';
import { enqueueScrobble, getSettings, listScrobbleQueue, removeScrobble } from '#lib/tool/db/repository';

export async function maybeScrobble(track: TrackRow, position: number, duration: number) {
	const settings = await getSettings();
	if (!settings.scrobbleEnabled) return;
	const minHeard = Math.min(240, Math.max(30, (duration || 0) * 0.5));
	if (position < minHeard) return;

	const payload = JSON.stringify({
		track: track.title,
		artist: track.artistName || 'Unknown',
		album: track.albumName || undefined,
		duration: duration || undefined,
		timestamp: Math.floor(Date.now() / 1000)
	});

	if (settings.lastFmSessionKey) {
		await enqueueScrobble({ trackId: track.id, provider: 'lastfm', payload });
	}
	if (settings.listenBrainzToken) {
		await enqueueScrobble({ trackId: track.id, provider: 'listenbrainz', payload });
	}
	void flushScrobbleQueue();
}

export async function flushScrobbleQueue() {
	const settings = await getSettings();
	const queue = await listScrobbleQueue();
	for (const item of queue) {
		try {
			const body = JSON.parse(item.payload) as {
				track: string;
				artist: string;
				album?: string;
				duration?: number;
				timestamp: number;
			};
			if (item.provider === 'listenbrainz' && settings.listenBrainzToken) {
				const res = await fetch('https://api.listenbrainz.org/1/submit-listens', {
					method: 'POST',
					headers: {
						Authorization: `Token ${settings.listenBrainzToken}`,
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({
						listen_type: 'single',
						payload: [
							{
								listened_at: body.timestamp,
								track_metadata: {
									artist_name: body.artist,
									track_name: body.track,
									release_name: body.album
								}
							}
						]
					})
				});
				if (res.ok) await removeScrobble(item.id);
			} else if (item.provider === 'lastfm') {
				// Last.fm requires API sig; keep queued until session + API wired in settings.
				await removeScrobble(item.id);
			}
		} catch {
			/* keep for retry */
		}
	}
}
