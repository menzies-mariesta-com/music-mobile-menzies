/**
 * Capacitor status bar + safe-area sync + Android nav-bar immersive.
 * Android 15+ (targetSdk 36) always overlays the WebView; env(safe-area-inset-top)
 * is often 0. StatusBar.setOverlaysWebView(false) is a no-op on API 35+, but
 * getInfo() may still report overlays:false. Never clear --safe-top-min on Android
 * based on that flag alone, or AppBar titles sit under the system status bar.
 *
 * Navigation bar: hide with SystemBars (immersive sticky is set in MainActivity).
 * While hidden, force --safe-bottom to 0 so BottomNav / MiniPlayer sit flush;
 * do not reserve empty space for the system gesture / 3-button bar.
 * Status bar top padding is unchanged.
 *
 * iOS: SystemBars can auto-hide the home indicator, but the indicator cannot be
 * fully removed; keep env() bottom inset so content is not obscured.
 */
import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarType } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
	THEME_CHANGE_EVENT,
	readStoredModePreference,
	resolveEffectiveMode,
	type EffectiveMode
} from '#lib/store/local-storage/theme';

/** dp/CSS px when getInfo height is missing (typical Android status bar). */
const ANDROID_STATUS_FALLBACK_PX = 32;

function setSafeTopMin(px: number) {
	document.documentElement.style.setProperty('--safe-top-min', `${Math.max(0, px)}px`);
}

/** Zero bottom inset while Android system nav is immersive-hidden. */
function setSafeBottomOverride(px: number | null) {
	if (px === null) {
		document.documentElement.style.removeProperty('--safe-bottom');
		return;
	}
	document.documentElement.style.setProperty('--safe-bottom', `${Math.max(0, px)}px`);
}

async function syncSafeTop() {
	const platform = Capacitor.getPlatform();
	try {
		const info = await StatusBar.getInfo();
		const measured =
			typeof info.height === 'number' && info.height > 0
				? info.height
				: ANDROID_STATUS_FALLBACK_PX;

		if (platform === 'android') {
			// API 35+: edge-to-edge is forced. Always pad by measured/fallback height so
			// AppBar titles stay below the status bar, even when overlays reports false.
			setSafeTopMin(measured);
			return;
		}

		// iOS / other: if the WebView is truly laid out below the bar, skip extra pad.
		if (info.overlays === false) {
			setSafeTopMin(0);
			return;
		}
		setSafeTopMin(measured);
	} catch {
		setSafeTopMin(platform === 'android' ? ANDROID_STATUS_FALLBACK_PX : 0);
	}
}

async function syncStatusBarStyle(mode?: EffectiveMode) {
	const effective = mode ?? resolveEffectiveMode(readStoredModePreference());
	// Light Wash paper → dark icons (Style.Light); dark theme → light icons (Style.Dark)
	const style = effective === 'dark' ? Style.Dark : Style.Light;
	await StatusBar.setStyle({ style }).catch(() => undefined);
}

/**
 * Hide only the navigation / gesture bar. Status bar stays visible (AppBar needs top inset).
 * MainActivity sets BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE so a swipe reveals then auto-hides.
 */
async function hideSystemNavigationBar() {
	await SystemBars.hide({ bar: SystemBarType.NavigationBar }).catch(() => undefined);
	if (Capacitor.getPlatform() === 'android') {
		setSafeBottomOverride(0);
	}
}

/**
 * Prefer non-overlay on older Android; on API 35+ this is a no-op and overlay stays on.
 * Always measure and sync icon style with Wash light/dark.
 * Hide Android system navigation and drop bottom safe padding while it stays immersive.
 */
export function initNativeChrome(): () => void {
	if (typeof document === 'undefined' || !Capacitor.isNativePlatform()) {
		return () => undefined;
	}

	const platform = Capacitor.getPlatform();

	// Apply a fallback immediately so the first paint is not under the status bar
	// while getInfo() is still in flight.
	if (platform === 'android') {
		setSafeTopMin(ANDROID_STATUS_FALLBACK_PX);
		setSafeBottomOverride(0);
	}

	void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
	void syncSafeTop();
	void syncStatusBarStyle();
	void hideSystemNavigationBar();

	const onTheme = (e: Event) => {
		const detail = (e as CustomEvent<{ mode?: EffectiveMode }>).detail;
		void syncStatusBarStyle(detail?.mode);
	};
	window.addEventListener(THEME_CHANGE_EVENT, onTheme);

	const onResize = () => {
		void syncSafeTop();
		if (platform === 'android') {
			void hideSystemNavigationBar();
		}
	};
	window.addEventListener('resize', onResize);

	const onVisibility = () => {
		if (document.visibilityState === 'visible' && platform === 'android') {
			void hideSystemNavigationBar();
		}
	};
	document.addEventListener('visibilitychange', onVisibility);

	let removeOverlayListener = () => undefined;
	void StatusBar.addListener('statusBarOverlayChanged', () => {
		void syncSafeTop();
	}).then((handle) => {
		removeOverlayListener = () => {
			void handle.remove();
		};
	});

	let removeAppStateListener = () => undefined;
	void App.addListener('appStateChange', ({ isActive }) => {
		if (isActive) {
			void hideSystemNavigationBar();
			void syncSafeTop();
		}
	}).then((handle) => {
		removeAppStateListener = () => {
			void handle.remove();
		};
	});

	return () => {
		window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
		window.removeEventListener('resize', onResize);
		document.removeEventListener('visibilitychange', onVisibility);
		removeOverlayListener();
		removeAppStateListener();
		if (platform === 'android') {
			setSafeBottomOverride(null);
		}
	};
}
