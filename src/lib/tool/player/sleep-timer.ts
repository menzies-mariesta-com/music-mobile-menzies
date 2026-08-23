import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

export type SleepMode = 'off' | 'minutes' | 'end-of-track';

type SleepState = {
	mode: SleepMode;
	endsAt: number | null;
	timerId: ReturnType<typeof setTimeout> | null;
};

let state: SleepState = { mode: 'off', endsAt: null, timerId: null };

export function getSleepState(): SleepState {
	return { ...state, timerId: state.timerId };
}

export function clearSleepTimer() {
	if (state.timerId) clearTimeout(state.timerId);
	state = { mode: 'off', endsAt: null, timerId: null };
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent('menzies-sleep-cleared'));
	}
}

export function setSleepMinutes(minutes: number) {
	clearSleepTimer();
	const endsAt = Date.now() + minutes * 60_000;
	const timerId = setTimeout(async () => {
		if (typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('menzies-sleep-fire'));
		}
		if (Capacitor.isNativePlatform()) {
			try {
				await Haptics.impact({ style: ImpactStyle.Medium });
			} catch {
				/* */
			}
		}
		clearSleepTimer();
	}, minutes * 60_000);
	state = { mode: 'minutes', endsAt, timerId };
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent('menzies-sleep-set', { detail: { endsAt } }));
	}
}

export function setSleepEndOfTrack() {
	clearSleepTimer();
	state = { mode: 'end-of-track', endsAt: null, timerId: null };
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent('menzies-sleep-set', { detail: { endsAt: Date.now() } }));
	}
}
