/** Menzies config + data path helpers (Capacitor / OS base dirs). */
export const MENZIES_APP_KEBAB = 'mobile-music';
export const MENZIES_FOLDER = `com.mariesta.menzies.${MENZIES_APP_KEBAB}`;
export const CAPACITOR_APP_ID = 'com.mariesta.menzies.mobile.music';
export const APP_DISPLAY_NAME = 'Menzies Music';

/** Relative path under Capacitor Filesystem Directory.Data / Preferences scope. */
export function menziesDataRelative(...parts: string[]): string {
	return ['menzies', MENZIES_FOLDER, ...parts].join('/');
}

export const PATHS = {
	db: menziesDataRelative('library.db'),
	pins: menziesDataRelative('pins'),
	artwork: menziesDataRelative('artwork'),
	lyrics: menziesDataRelative('lyrics'),
	cache: menziesDataRelative('cache')
} as const;
