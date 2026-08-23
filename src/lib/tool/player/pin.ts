import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { PATHS } from '#lib/tool/paths';
import { setTrackStats, getTrack } from '#lib/tool/db/repository';
import { resolvePlayableUrl } from '#lib/tool/library/scanner';

export async function pinTrack(trackId: string): Promise<boolean> {
	const track = await getTrack(trackId);
	if (!track) return false;

	if (!Capacitor.isNativePlatform()) {
		await setTrackStats(trackId, { pinned: true, pinPath: track.uri });
		return true;
	}

	try {
		const path = `${PATHS.pins}/${trackId}.${track.format || 'bin'}`;
		const url = resolvePlayableUrl(track.uri);
		const res = await fetch(url);
		const blob = await res.blob();
		const buffer = await blob.arrayBuffer();
		const bytes = new Uint8Array(buffer);
		let binary = '';
		for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
		const base64 = btoa(binary);
		await Filesystem.mkdir({ path: PATHS.pins, directory: Directory.Data, recursive: true });
		await Filesystem.writeFile({ path, data: base64, directory: Directory.Data });
		await setTrackStats(trackId, { pinned: true, pinPath: path });
		return true;
	} catch {
		return false;
	}
}

export async function unpinTrack(trackId: string): Promise<void> {
	const track = await getTrack(trackId);
	if (track?.pinPath && Capacitor.isNativePlatform()) {
		try {
			await Filesystem.deleteFile({ path: track.pinPath, directory: Directory.Data });
		} catch {
			/* */
		}
	}
	await setTrackStats(trackId, { pinned: false, pinPath: null });
}
