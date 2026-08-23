/**
 * Capgo NativeAudio MediaSession / Android notification artwork.
 * Capgo loadArtwork only accepts file:// (or scheme-less paths) and http(s).
 * UI uses convertFileSrc / blob URLs; those must be resolved to file:// for Capgo.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import {
	artworkUrl,
	getArtworkNativeFileUri,
	resolveArtworkUrl
} from '#lib/tool/library/artwork';
import { PATHS } from '#lib/tool/paths';

const LOG = '[menzies-player]';
const FALLBACK_CACHE = `${PATHS.cache}/notify/wash-fallback.png`;
const CURRENT_CACHE = `${PATHS.cache}/notify/current.jpg`;

let fallbackFileUri: string | null = null;

function plog(...args: unknown[]) {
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

function formatErr(err: unknown): string {
	if (err instanceof Error && err.message) return err.message;
	if (typeof err === 'string' && err) return err;
	try {
		return JSON.stringify(err);
	} catch {
		return String(err);
	}
}

function normalizeFileUri(uri: string): string {
	if (uri.startsWith('file://')) return uri;
	if (uri.startsWith('/')) return `file://${uri}`;
	return uri;
}

async function mkdirOk(path: string, directory: Directory) {
	try {
		await Filesystem.mkdir({ path, directory, recursive: true });
	} catch (e) {
		const msg = formatErr(e).toLowerCase();
		if (!msg.includes('already exists') && !msg.includes('exists')) throw e;
	}
}

async function uriFromPath(path: string, directory: Directory): Promise<string> {
	const { uri } = await Filesystem.getUri({ path, directory });
	return normalizeFileUri(uri);
}

async function writeBlob(path: string, directory: Directory, blob: Blob): Promise<string> {
	const bytes = new Uint8Array(await blob.arrayBuffer());
	let binary = '';
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	const b64 = btoa(binary);
	await Filesystem.writeFile({ path, data: b64, directory });
	return uriFromPath(path, directory);
}

async function fileExists(path: string, directory: Directory): Promise<boolean> {
	try {
		await Filesystem.stat({ path, directory });
		return true;
	} catch {
		return false;
	}
}

/**
 * Materialize Wash Disc3 app icon into cache for Capgo when a track has no cover.
 */
async function ensureWashFallbackFile(): Promise<string> {
	if (fallbackFileUri) return fallbackFileUri;
	await mkdirOk(`${PATHS.cache}/notify`, Directory.Cache);
	if (await fileExists(FALLBACK_CACHE, Directory.Cache)) {
		fallbackFileUri = await uriFromPath(FALLBACK_CACHE, Directory.Cache);
		return fallbackFileUri;
	}
	const res = await fetch('/icon-1024.png');
	if (!res.ok) throw new Error(`fallback icon fetch ${res.status}`);
	const blob = await res.blob();
	fallbackFileUri = await writeBlob(FALLBACK_CACHE, Directory.Cache, blob);
	plog('notification wash fallback ready', fallbackFileUri);
	return fallbackFileUri;
}

/**
 * Fetch a WebView-reachable display URL and write a Capgo-readable file:// copy.
 */
async function materializeDisplayUrl(displayUrl: string): Promise<string | null> {
	if (/^https?:\/\//i.test(displayUrl) && !displayUrl.includes('_capacitor_file_')) {
		// Real remote HTTP(S): Capgo can load directly
		if (!displayUrl.includes('localhost') && !displayUrl.includes('127.0.0.1')) {
			return displayUrl;
		}
	}
	if (displayUrl.startsWith('file://')) return normalizeFileUri(displayUrl);

	try {
		await mkdirOk(`${PATHS.cache}/notify`, Directory.Cache);
		const res = await fetch(displayUrl);
		if (!res.ok) throw new Error(`art fetch ${res.status}`);
		const blob = await res.blob();
		if (!blob.size) throw new Error('empty artwork blob');
		const mime = blob.type || 'image/jpeg';
		const path = mime.includes('png') ? CURRENT_CACHE.replace(/\.jpg$/, '.png') : CURRENT_CACHE;
		return await writeBlob(path, Directory.Cache, blob);
	} catch (e) {
		plog('materialize display artwork failed', formatErr(e));
		return null;
	}
}

/**
 * Resolve a Capgo-safe artwork URL for MediaSession / Android media notification.
 * Always returns a usable image URL on native (track cover or Wash fallback).
 * On web, returns the in-memory display URL (blob/https) or null.
 */
export async function ensureNotificationArtwork(
	artworkKey: string | null | undefined
): Promise<string | null> {
	if (!artworkKey) {
		if (!Capacitor.isNativePlatform()) return null;
		try {
			return await ensureWashFallbackFile();
		} catch {
			return null;
		}
	}

	// Ensure display map is warm (also gives convertFileSrc for fallback materialize)
	const display =
		artworkUrl(artworkKey) ?? (await resolveArtworkUrl(artworkKey).catch(() => null));

	if (!Capacitor.isNativePlatform()) {
		return display;
	}

	try {
		const nativeFile = await getArtworkNativeFileUri(artworkKey);
		if (nativeFile) {
			plog('notification artwork from Data file', { key: artworkKey });
			return nativeFile;
		}

		if (display) {
			const materialized = await materializeDisplayUrl(display);
			if (materialized) {
				plog('notification artwork materialized', {
					key: artworkKey,
					kind: display.startsWith('blob:')
						? 'blob'
						: display.includes('_capacitor_file_')
							? 'capacitor'
							: display.startsWith('http')
								? 'http'
								: 'other'
				});
				return materialized;
			}
		}

		const fallback = await ensureWashFallbackFile();
		plog('notification artwork fallback Wash icon', { key: artworkKey });
		return fallback;
	} catch (e) {
		plog('ensureNotificationArtwork failed', formatErr(e));
		try {
			return await ensureWashFallbackFile();
		} catch {
			return null;
		}
	}
}

/** WebView / MediaMetadata artwork src (blob, https, or convertFileSrc). */
export function mediaSessionArtworkSrc(capgoOrDisplayUrl: string | null | undefined): string | null {
	if (!capgoOrDisplayUrl) return null;
	if (
		capgoOrDisplayUrl.startsWith('blob:') ||
		/^https?:\/\//i.test(capgoOrDisplayUrl) ||
		capgoOrDisplayUrl.startsWith('data:')
	) {
		return capgoOrDisplayUrl;
	}
	if (capgoOrDisplayUrl.startsWith('file://') || capgoOrDisplayUrl.startsWith('/')) {
		return Capacitor.convertFileSrc(
			capgoOrDisplayUrl.startsWith('/') && !capgoOrDisplayUrl.startsWith('file:')
				? `file://${capgoOrDisplayUrl}`
				: capgoOrDisplayUrl
		);
	}
	return capgoOrDisplayUrl;
}
