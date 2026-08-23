/** Optional MusicBrainz / Discogs-style lookup when network is available. */
export type LookupResult = {
	title?: string;
	artist?: string;
	album?: string;
	year?: number;
	genre?: string;
	mbid?: string;
};

export async function lookupMusicBrainz(
	artist: string,
	title: string
): Promise<LookupResult | null> {
	try {
		const q = `recording:"${title}" AND artist:"${artist}"`;
		const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(q)}&fmt=json&limit=1`;
		const res = await fetch(url, {
			headers: { 'User-Agent': 'MenziesMusic/0.1.0 ( personal local player )' }
		});
		if (!res.ok) return null;
		const data = (await res.json()) as {
			recordings?: {
				id: string;
				title: string;
				'artist-credit'?: { name: string }[];
				releases?: { title: string; date?: string }[];
				tags?: { name: string }[];
			}[];
		};
		const rec = data.recordings?.[0];
		if (!rec) return null;
		const year = rec.releases?.[0]?.date
			? Number(String(rec.releases[0].date).slice(0, 4))
			: undefined;
		return {
			title: rec.title,
			artist: rec['artist-credit']?.[0]?.name,
			album: rec.releases?.[0]?.title,
			year: Number.isFinite(year) ? year : undefined,
			genre: rec.tags?.[0]?.name,
			mbid: rec.id
		};
	} catch {
		return null;
	}
}
