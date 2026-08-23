export type EqPreset = {
	id: string;
	label: string;
	bands: number[];
};

/** 10-band gains in dB-ish units (-12..12). Applied when native EQ bridge exists. */
export const EQ_PRESETS: EqPreset[] = [
	{ id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
	{ id: 'bass-boost', label: 'Bass boost', bands: [6, 5, 3, 1, 0, 0, 0, 0, 0, 0] },
	{ id: 'treble-boost', label: 'Treble boost', bands: [0, 0, 0, 0, 0, 1, 2, 4, 5, 6] },
	{ id: 'vocal', label: 'Vocal', bands: [-2, -1, 0, 2, 4, 4, 2, 0, -1, -2] },
	{ id: 'rock', label: 'Rock', bands: [4, 3, 1, 0, -1, 0, 2, 3, 3, 3] },
	{ id: 'electronic', label: 'Electronic', bands: [5, 4, 1, 0, -2, 0, 1, 2, 4, 5] },
	{ id: 'classical', label: 'Classical', bands: [0, 0, 0, 0, 0, 0, -2, -2, -2, -3] },
	{ id: 'custom', label: 'Custom', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
];

export const EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export function getPreset(id: string): EqPreset {
	return EQ_PRESETS.find((p) => p.id === id) ?? EQ_PRESETS[0];
}

/** Placeholder for native ExoPlayer / AVAudioUnitEQ bridge. */
export async function applyEqNative(_bands: number[]): Promise<boolean> {
	return false;
}
