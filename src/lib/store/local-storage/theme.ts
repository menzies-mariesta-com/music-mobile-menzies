/**
 * App theme SoT: Wash pigments + light/dark/system. Always persist for personal app.
 */
import {
	MODE_STORAGE_KEY as WASH_MODE_STORAGE_KEY,
	THEME_CHANGE_EVENT,
	THEME_STORAGE_KEY as WASH_THEME_STORAGE_KEY,
	isThemeMode,
	isWatercolorTheme,
	themeDataAttr,
	watercolorThemes,
	type ThemeMode,
	type WatercolorThemeId
} from '@menzies-mariesta-com/menzies-design-wash-ui/theme';
import {
	applyBrushPreset,
	brushPresets,
	getBrushPreset,
	type BrushPreset
} from '@menzies-mariesta-com/menzies-design-wash-ui/brush';

export type { ThemeMode, WatercolorThemeId, BrushPreset };
export { watercolorThemes, brushPresets, WASH_THEME_STORAGE_KEY, WASH_MODE_STORAGE_KEY, THEME_CHANGE_EVENT };

export const DEFAULT_PIGMENT: WatercolorThemeId = 'crimson';
export const DEFAULT_BRUSH = 'cloud-mop';
export type ModePreference = ThemeMode | 'system';
export type EffectiveMode = ThemeMode;

export type ThemeSelection = {
	pigment: WatercolorThemeId;
	mode: ModePreference;
};

export const MODE_PREFERENCE_STORAGE_KEY = 'menzies-music-mode-preference';
export const BRUSH_STORAGE_KEY = 'menzies-music-brush';

export function isModePreference(value: string | null | undefined): value is ModePreference {
	return value === 'light' || value === 'dark' || value === 'system';
}

export function readStoredPigment(): WatercolorThemeId {
	if (typeof localStorage === 'undefined') return DEFAULT_PIGMENT;
	try {
		const stored = localStorage.getItem(WASH_THEME_STORAGE_KEY);
		if (stored && isWatercolorTheme(stored)) return stored;
		return DEFAULT_PIGMENT;
	} catch {
		return DEFAULT_PIGMENT;
	}
}

export function readStoredModePreference(): ModePreference {
	if (typeof localStorage === 'undefined') return 'system';
	try {
		const pref = localStorage.getItem(MODE_PREFERENCE_STORAGE_KEY);
		if (isModePreference(pref)) return pref;
		const washMode = localStorage.getItem(WASH_MODE_STORAGE_KEY);
		if (washMode && isThemeMode(washMode)) return washMode;
		return 'system';
	} catch {
		return 'system';
	}
}

export function readStoredSelection(): ThemeSelection {
	return { pigment: readStoredPigment(), mode: readStoredModePreference() };
}

export function readStoredBrush(): string {
	if (typeof localStorage === 'undefined') return DEFAULT_BRUSH;
	try {
		return localStorage.getItem(BRUSH_STORAGE_KEY) ?? DEFAULT_BRUSH;
	} catch {
		return DEFAULT_BRUSH;
	}
}

export function systemMode(): ThemeMode {
	if (typeof window === 'undefined') return 'light';
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveEffectiveMode(preference: ModePreference = readStoredModePreference()): EffectiveMode {
	return preference === 'system' ? systemMode() : preference;
}

export function resolveEffectiveThemeAttr(selection: ThemeSelection = readStoredSelection()): string {
	return themeDataAttr(selection.pigment, resolveEffectiveMode(selection.mode));
}

export function pigmentSwatch(pigment: WatercolorThemeId): string {
	return watercolorThemes.find((t) => t.id === pigment)?.swatch ?? '#9E2F3E';
}

export function applyThemeSelection(
	selection: ThemeSelection,
	options: { persist?: boolean } = {}
): { selection: ThemeSelection; effectiveMode: EffectiveMode; dataTheme: string } {
	const pigment = isWatercolorTheme(selection.pigment) ? selection.pigment : DEFAULT_PIGMENT;
	const mode: ModePreference = isModePreference(selection.mode) ? selection.mode : 'system';
	const effectiveMode = resolveEffectiveMode(mode);
	const dataTheme = themeDataAttr(pigment, effectiveMode);

	if (typeof document !== 'undefined') {
		const root = document.documentElement;
		root.setAttribute('data-theme', dataTheme);
		root.dataset.themePigment = pigment;
		root.dataset.themeModePreference = mode;
		root.dataset.themeMode = effectiveMode;
	}

	if (options.persist !== false && typeof localStorage !== 'undefined') {
		try {
			localStorage.setItem(WASH_THEME_STORAGE_KEY, pigment);
			localStorage.setItem(WASH_MODE_STORAGE_KEY, effectiveMode);
			localStorage.setItem(MODE_PREFERENCE_STORAGE_KEY, mode);
		} catch {
			/* ignore */
		}
	}

	if (typeof document !== 'undefined') {
		const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
		if (meta) meta.setAttribute('content', pigmentSwatch(pigment));
	}

	if (typeof window !== 'undefined') {
		window.dispatchEvent(
			new CustomEvent(THEME_CHANGE_EVENT, { detail: { pigment, mode: effectiveMode } })
		);
	}

	return { selection: { pigment, mode }, effectiveMode, dataTheme };
}

export function applyModePreference(mode: ModePreference) {
	return applyThemeSelection({ pigment: readStoredPigment(), mode });
}

export function applyPigment(pigment: WatercolorThemeId) {
	return applyThemeSelection({ pigment, mode: readStoredModePreference() });
}

export function applyBrushSelection(brushId: string, options: { persist?: boolean } = {}) {
	const id = brushPresets.some((b) => b.id === brushId) ? brushId : DEFAULT_BRUSH;
	applyBrushPreset(id);
	if (options.persist !== false && typeof localStorage !== 'undefined') {
		try {
			localStorage.setItem(BRUSH_STORAGE_KEY, id);
		} catch {
			/* ignore */
		}
	}
	return id;
}

export function listBrushPresets(): BrushPreset[] {
	return brushPresets as BrushPreset[];
}

export function getBrush(brushId: string): BrushPreset {
	return getBrushPreset(brushId);
}

type ThemeOrigin = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'> | { x: number; y: number };

function originPoint(origin: ThemeOrigin): { x: number; y: number } {
	if ('x' in origin && 'y' in origin && !('left' in origin)) {
		return { x: origin.x, y: origin.y };
	}
	const box = origin as DOMRect;
	return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export async function setThemeSelectionWithCircleTransition(
	selection: ThemeSelection,
	origin: ThemeOrigin
) {
	const next = {
		pigment: isWatercolorTheme(selection.pigment) ? selection.pigment : DEFAULT_PIGMENT,
		mode: (isModePreference(selection.mode) ? selection.mode : 'system') as ModePreference
	};
	const nextTheme = themeDataAttr(next.pigment, resolveEffectiveMode(next.mode));
	const current = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;

	if (
		typeof document !== 'undefined' &&
		current !== nextTheme &&
		'startViewTransition' in document &&
		!window.matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		const { x, y } = originPoint(origin);
		const endRadius = Math.hypot(
			Math.max(x, window.innerWidth - x),
			Math.max(y, window.innerHeight - y)
		);
		const vt = (
			document as Document & {
				startViewTransition: (cb: () => void) => { ready: Promise<void> };
			}
		).startViewTransition(() => {
			applyThemeSelection(next);
		});
		await vt.ready;
		document.documentElement.animate(
			{
				clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`]
			},
			{
				duration: 450,
				easing: 'ease-in-out',
				pseudoElement: '::view-transition-new(root)'
			}
		);
		return applyThemeSelection(next);
	}

	return applyThemeSelection(next);
}
