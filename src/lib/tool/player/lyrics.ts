export type LrcLine = { time: number; text: string };

export function parseLrc(raw: string): LrcLine[] {
	const lines: LrcLine[] = [];
	const re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/g;
	for (const line of raw.split(/\r?\n/)) {
		re.lastIndex = 0;
		let m: RegExpExecArray | null;
		while ((m = re.exec(line))) {
			const min = Number(m[1]);
			const sec = Number(m[2]);
			const frac = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
			const text = m[4].trim();
			lines.push({ time: min * 60 + sec + frac / 1000, text });
		}
	}
	return lines.sort((a, b) => a.time - b.time);
}

export function activeLrcIndex(lines: LrcLine[], position: number): number {
	let idx = -1;
	for (let i = 0; i < lines.length; i++) {
		if (lines[i].time <= position) idx = i;
		else break;
	}
	return idx;
}

export async function loadLyricsForTrack(
	trackId: string,
	relativePath: string,
	online: boolean
): Promise<{ plain: string | null; lrc: string | null; source: 'local' | 'fetched' | 'manual' } | null> {
	const { getLyrics, upsertLyrics } = await import('#lib/tool/db/repository');
	const cached = await getLyrics(trackId);
	if (cached) return cached;

	// Local .lrc beside file (web: look for matching name in selected files)
	const webFiles = (window as unknown as { __menziesWebFiles?: File[] }).__menziesWebFiles;
	if (webFiles) {
		const base = relativePath.replace(/\.[^.]+$/, '');
		const lrcFile = webFiles.find(
			(f) =>
				(f.webkitRelativePath || f.name).replace(/\.[^.]+$/, '') === base &&
				f.name.toLowerCase().endsWith('.lrc')
		);
		if (lrcFile) {
			const text = await lrcFile.text();
			const row = {
				trackId,
				plain: null,
				lrc: text,
				source: 'local' as const,
				updatedAt: new Date().toISOString()
			};
			await upsertLyrics(row);
			return row;
		}
	}

	if (online) {
		// Optional online fetch left as extension point (LRCLIB)
		try {
			const { getTrack } = await import('#lib/tool/db/repository');
			const t = await getTrack(trackId);
			if (t?.artistName && t.title) {
				const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(t.artistName)}&track_name=${encodeURIComponent(t.title)}&album_name=${encodeURIComponent(t.albumName || '')}&duration=${Math.round(t.duration || 0)}`;
				const res = await fetch(url);
				if (res.ok) {
					const data = (await res.json()) as { syncedLyrics?: string; plainLyrics?: string };
					const row = {
						trackId,
						plain: data.plainLyrics ?? null,
						lrc: data.syncedLyrics ?? null,
						source: 'fetched' as const,
						updatedAt: new Date().toISOString()
					};
					await upsertLyrics(row);
					return row;
				}
			}
		} catch {
			/* offline */
		}
	}
	return null;
}
