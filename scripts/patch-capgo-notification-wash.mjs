#!/usr/bin/env node
/**
 * Capgo NativeAudio MediaStyle notification: Wash mineral accent + app icon.
 * System MediaStyle cannot paint full watercolor, but colorized accent +
 * large album art (from JS) makes the chrome feel branded.
 */
import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = path.join(
	ROOT,
	'node_modules/@capgo/capacitor-native-audio/android/src/main/java/ee/forgr/audio/NativeAudio.java'
);

const MARKER = '/* menzies-wash-notification */';

const OLD_BUILDER = `        NotificationCompat.Builder notificationBuilder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title)
            .setContentText(artist)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(isPlaying)`;

const NEW_BUILDER = `        ${MARKER}
        int washAccent = 0xFF276C8E; // mineral blue (Wash UI)
        int appIcon = getContext().getApplicationInfo().icon;
        if (appIcon == 0) {
            appIcon = android.R.drawable.ic_media_play;
        }
        NotificationCompat.Builder notificationBuilder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(appIcon)
            .setColor(washAccent)
            .setColorized(true)
            .setContentTitle(title)
            .setContentText(artist)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(isPlaying)`;

const OLD_CHANNEL = `            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Audio Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Shows currently playing audio");`;

const NEW_CHANNEL = `            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Menzies Music", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Now playing with album art");
            channel.setShowBadge(false);`;

async function exists(p) {
	try {
		await access(p);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	if (!(await exists(TARGET))) {
		console.log('[patch-capgo-notification-wash] Capgo NativeAudio missing; skip');
		return;
	}
	let text = await readFile(TARGET, 'utf8');
	if (text.includes(MARKER)) {
		console.log('[patch-capgo-notification-wash] already patched');
		return;
	}
	if (!text.includes(OLD_BUILDER)) {
		console.warn(
			'[patch-capgo-notification-wash] showNotification builder not found; Capgo may have changed'
		);
		return;
	}
	text = text.replace(OLD_BUILDER, NEW_BUILDER);
	if (text.includes(OLD_CHANNEL)) {
		text = text.replace(OLD_CHANNEL, NEW_CHANNEL);
	}
	await writeFile(TARGET, text, 'utf8');
	console.log('[patch-capgo-notification-wash] patched NativeAudio MediaStyle Wash accent');
}

main().catch((err) => {
	console.error('[patch-capgo-notification-wash]', err);
	process.exitCode = 1;
});
