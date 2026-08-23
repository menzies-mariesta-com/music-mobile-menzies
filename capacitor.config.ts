import type { CapacitorConfig } from '@capacitor/core';

const config: CapacitorConfig = {
	appId: 'com.mariesta.menzies.mobile.music',
	appName: 'Menzies Music',
	webDir: 'build',
	server: {
		androidScheme: 'https'
	},
	plugins: {
		SplashScreen: {
			launchAutoHide: true,
			backgroundColor: '#1a1512'
		},
		StatusBar: {
			/* Ignored on Android 15+ (always overlays); still helps older devices / iOS */
			overlaysWebView: false,
			/* Dark icons for light Wash paper; runtime syncs with theme in native-chrome */
			style: 'LIGHT'
		},
		SystemBars: {
			/* Keep status bar; NavigationBar hide is applied at runtime in native-chrome */
			insetsHandling: 'css'
		}
	},
	android: {
		allowMixedContent: true
	},
	ios: {
		contentInset: 'automatic',
		backgroundColor: '#1a1512'
	}
};

export default config;
