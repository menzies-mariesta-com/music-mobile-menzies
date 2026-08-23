<script lang="ts">
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { EQ_PRESETS, EQ_FREQS, getPreset } from '#lib/tool/player/eq';
	import { player, setEq, setCrossfade, setGapless } from '#lib/store/state/player';
	import { updateSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let bands = $state([...$player.eqBands]);
	let preset = $state($player.eqPreset);

	function applyPreset(id: string) {
		const p = getPreset(id);
		preset = p.id;
		bands = [...p.bands];
		setEq(preset, bands);
		void updateSettings({ eqPreset: preset, eqBands: bands });
	}

	function updateBand(i: number, v: number) {
		bands[i] = v;
		preset = 'custom';
		setEq(preset, bands);
		void updateSettings({ eqPreset: preset, eqBands: bands });
	}
</script>

<svelte:head>
	<title>Equalizer · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Equalizer & playback" />
	{/snippet}

	<div class="mb-4 flex flex-wrap gap-2">
	{#each EQ_PRESETS as p}
		<button
			type="button"
			class="btn btn-sm cursor-pointer {preset === p.id ? 'btn-primary' : 'btn-ghost'}"
			onclick={() => applyPreset(p.id)}>{p.label}</button
		>
	{/each}
</div>

<div class="mb-6 flex h-40 items-end justify-between gap-1 overflow-x-auto px-1">
	{#each bands as gain, i}
		<label class="flex h-full flex-col items-center gap-1">
			<input
				type="range"
				class="range range-primary range-xs h-28 cursor-pointer"
				style="writing-mode: vertical-lr; direction: rtl;"
				min="-12"
				max="12"
				step="1"
				value={gain}
				oninput={(e) => updateBand(i, Number((e.currentTarget as HTMLInputElement).value))}
			/>
			<span class="text-[9px] text-base-content/50">{EQ_FREQS[i]}</span>
		</label>
	{/each}
</div>

<div class="wash-panel space-y-3 p-4">
	<label class="flex items-center justify-between gap-3">
		<span>Crossfade (ms)</span>
		<input
			type="number"
			class="input input-bordered input-sm w-28 cursor-text"
			min="0"
			max="12000"
			step="100"
			value={$player.crossfadeMs}
			oninput={(e) => {
				const v = Number((e.currentTarget as HTMLInputElement).value);
				setCrossfade(v);
				void updateSettings({ crossfadeMs: v });
			}}
		/>
	</label>
	<label class="flex cursor-pointer items-center justify-between gap-3">
		<span>Gapless playback</span>
		<input
			type="checkbox"
			class="toggle toggle-primary cursor-pointer"
			checked={$player.gapless}
			onchange={(e) => {
				const on = (e.currentTarget as HTMLInputElement).checked;
				setGapless(on);
				void updateSettings({ gapless: on });
			}}
		/>
	</label>
	<p class="text-xs text-base-content/50">
		Gapless and EQ use the native music-engine bridge on device builds. Web preview stores your
		preferences.
	</p>
</div>
</AppPage>
