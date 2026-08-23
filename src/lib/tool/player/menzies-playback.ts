import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Local Capacitor plugin: Android media-playback foreground service.
 * Keeps the process eligible for background audio while Capgo plays.
 */
export type MenziesPlaybackPlugin = {
	start(options?: { title?: string; artist?: string }): Promise<{ running: boolean }>;
	stop(): Promise<{ running: boolean }>;
};

const MenziesPlayback = registerPlugin<MenziesPlaybackPlugin>('MenziesPlayback');

const LOG = '[menzies-player]';

export async function startPlaybackKeepAlive(meta?: {
	title?: string;
	artist?: string;
}): Promise<void> {
	if (Capacitor.getPlatform() !== 'android') return;
	try {
		await MenziesPlayback.start({
			title: meta?.title || 'Menzies Music',
			artist: meta?.artist || 'Playing'
		});
		console.info(`${LOG} playback FGS started`);
	} catch (e) {
		console.warn(`${LOG} playback FGS start failed`, e);
	}
}

export async function stopPlaybackKeepAlive(): Promise<void> {
	if (Capacitor.getPlatform() !== 'android') return;
	try {
		await MenziesPlayback.stop();
		console.info(`${LOG} playback FGS stopped`);
	} catch (e) {
		console.warn(`${LOG} playback FGS stop failed`, e);
	}
}
