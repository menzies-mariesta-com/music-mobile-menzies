/**
 * Restore library covers when the app returns to the foreground.
 * Debounced so rapid app switches do not thrash SAF / filesystem I/O.
 */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { refreshArtworkOnResume } from '#lib/tool/library/scanner';

const LOG = '[menzies-library]';
const DEBOUNCE_MS = 2000;

let lastRunAt = 0;
let inFlight: Promise<void> | null = null;

async function runRefresh(reason: string) {
	const now = Date.now();
	if (inFlight) {
		console.info(`${LOG} artwork refresh skipped (in flight)`, reason);
		return;
	}
	if (now - lastRunAt < DEBOUNCE_MS) {
		console.info(`${LOG} artwork refresh debounced`, reason);
		return;
	}
	lastRunAt = now;
	inFlight = (async () => {
		try {
			const result = await refreshArtworkOnResume();
			console.info(`${LOG} artwork refresh ${reason}`, JSON.stringify(result));
		} catch (e) {
			console.info(
				`${LOG} artwork refresh failed`,
				e instanceof Error ? e.message : e
			);
		} finally {
			inFlight = null;
		}
	})();
	await inFlight;
}

/**
 * Cold start + appStateChange / visibility resume.
 * Returns a disposer for layout onMount cleanup.
 */
export function startArtworkLifecycle(): () => void {
	void runRefresh('start');

	const unsubs: Array<() => void> = [];

	if (Capacitor.isNativePlatform()) {
		const handle = App.addListener('appStateChange', ({ isActive }) => {
			if (isActive) void runRefresh('appStateChange');
		});
		unsubs.push(() => {
			void handle.then((h) => h.remove());
		});
	}

	const onVis = () => {
		if (document.visibilityState === 'visible') void runRefresh('visibilitychange');
	};
	document.addEventListener('visibilitychange', onVis);
	unsubs.push(() => document.removeEventListener('visibilitychange', onVis));

	return () => {
		for (const u of unsubs) u();
	};
}
