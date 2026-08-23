import { Capacitor } from '@capacitor/core';

export type CastState = {
	available: boolean;
	connected: boolean;
	deviceName: string | null;
	message: string;
};

let state: CastState = {
	available: false,
	connected: false,
	deviceName: null,
	message: 'Casting initializes on native builds with Chromecast / AirPlay.'
};

export function getCastState(): CastState {
	return { ...state };
}

export async function initCast(): Promise<CastState> {
	if (!Capacitor.isNativePlatform()) {
		state = {
			available: false,
			connected: false,
			deviceName: null,
			message: 'Cast is available in the Android / iOS app builds.'
		};
		return getCastState();
	}
	// Native bridge hook (plugins/music-engine). Until linked, report platform-ready stub.
	state = {
		available: true,
		connected: false,
		deviceName: null,
		message:
			Capacitor.getPlatform() === 'ios'
				? 'Use AirPlay from the system route picker while playing.'
				: 'Chromecast route picker will appear when a device is nearby.'
	};
	return getCastState();
}

export async function openCastPicker(): Promise<void> {
	await initCast();
	state = {
		...state,
		message: state.available
			? 'Open the system cast / AirPlay sheet from the now playing screen.'
			: state.message
	};
}
