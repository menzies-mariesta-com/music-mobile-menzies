/**
 * Wash UI foundation: pigment theme + brush CSS vars + global ripple.
 * Avoid /core (0.1.0 React leak).
 */
import {
	applyBrushPreset,
	type BrushPreset
} from '@menzies-mariesta-com/menzies-design-wash-ui/brush';
import {
	themeDataAttr,
	watercolorThemes,
	type ThemeMode,
	type WatercolorThemeId
} from '@menzies-mariesta-com/menzies-design-wash-ui/theme';
import {
	applyBrushSelection,
	applyThemeSelection,
	readStoredBrush,
	readStoredSelection
} from '#lib/store/local-storage/theme';
import { attachGlobalRipple } from './wash-ripple';

export { washRecipes, washPageShell, washPanel } from './wash-recipes';
export {
	attachGlobalRipple,
	spawnRipple,
	clearRipples,
	prefersReducedMotion,
	findRippleHost
} from './wash-ripple';
export type { RippleOrigin, SpawnRippleOptions } from './wash-ripple';

export { themeDataAttr, watercolorThemes, applyBrushPreset };
export type { ThemeMode, WatercolorThemeId, BrushPreset };

export const DEFAULT_PIGMENT = 'crimson' as const satisfies WatercolorThemeId;

export type WashFoundationOptions = {
	brushId?: string;
	ripple?: boolean;
	theme?: boolean;
};

export type WashFoundationHandle = {
	destroy: () => void;
};

export function initWashFoundation(options: WashFoundationOptions = {}): WashFoundationHandle {
	if (typeof document === 'undefined') {
		return { destroy() {} };
	}

	if (options.theme !== false) {
		applyThemeSelection(readStoredSelection());
	}

	const brushId = options.brushId ?? readStoredBrush();
	applyBrushSelection(brushId);

	const detachRipple = options.ripple === false ? () => undefined : attachGlobalRipple();

	const onScheme = () => {
		const sel = readStoredSelection();
		if (sel.mode === 'system') applyThemeSelection(sel);
	};
	const mq = window.matchMedia('(prefers-color-scheme: dark)');
	mq.addEventListener('change', onScheme);

	return {
		destroy() {
			detachRipple();
			mq.removeEventListener('change', onScheme);
		}
	};
}
