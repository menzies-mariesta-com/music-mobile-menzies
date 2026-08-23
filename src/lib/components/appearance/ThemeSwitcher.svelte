<script lang="ts">
	import {
		watercolorThemes,
		readStoredSelection,
		setThemeSelectionWithCircleTransition,
		type ModePreference,
		type WatercolorThemeId
	} from '#lib/store/local-storage/theme';

	type ThemeEntry = { id: WatercolorThemeId; label: string; swatch: string };
	const themes = watercolorThemes as unknown as ThemeEntry[];

	let selection = $state(readStoredSelection());

	function setMode(mode: ModePreference, el: HTMLElement) {
		selection = { ...selection, mode };
		void setThemeSelectionWithCircleTransition(selection, el.getBoundingClientRect());
	}

	function setPigment(pigment: WatercolorThemeId, el: HTMLElement) {
		selection = { ...selection, pigment };
		void setThemeSelectionWithCircleTransition(selection, el.getBoundingClientRect());
	}
</script>

<section class="space-y-4">
	<div>
		<h3 class="mb-2 text-sm font-semibold text-base-content/70">Mode</h3>
		<div class="join">
			{#each [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']] as [mode, label]}
				<button
					type="button"
					class="btn join-item cursor-pointer {selection.mode === mode ? 'btn-primary' : 'btn-ghost'}"
					onclick={(e) => setMode(mode as ModePreference, e.currentTarget)}
				>
					{label}
				</button>
			{/each}
		</div>
	</div>

	<div>
		<h3 class="mb-2 text-sm font-semibold text-base-content/70">Pigment ({themes.length})</h3>
		<div class="grid grid-cols-5 gap-2 sm:grid-cols-6">
			{#each themes as theme}
				<button
					type="button"
					class="flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-2 transition {selection.pigment ===
					theme.id
						? 'border-primary ring-2 ring-primary/40'
						: 'border-ink-border/40'}"
					onclick={(e) => setPigment(theme.id, e.currentTarget)}
					aria-label={theme.label || theme.id}
					aria-pressed={selection.pigment === theme.id}
				>
					<span
						class="h-8 w-8 rounded-full border border-ink-border/30"
						style="background:{theme.swatch}"
					></span>
					<span class="truncate text-[10px] capitalize">{theme.id}</span>
				</button>
			{/each}
		</div>
	</div>
</section>
