/**
 * Custom Capacitor music-engine bridge stubs.
 * Wire ExoPlayer / AVQueuePlayer for gapless, EQ, and cast on native.
 */
export interface MusicEnginePlugin {
	applyEq(options: { bands: number[] }): Promise<void>;
	setCrossfade(options: { ms: number }): Promise<void>;
	setGapless(options: { enabled: boolean }): Promise<void>;
	openCastPicker(): Promise<void>;
}

export const MusicEngine = {
	async applyEq() {
		/* native stub */
	},
	async setCrossfade() {
		/* native stub */
	},
	async setGapless() {
		/* native stub */
	},
	async openCastPicker() {
		/* native stub */
	}
} satisfies MusicEnginePlugin;
