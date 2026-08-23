<script lang="ts">
	import { EQ_FREQS } from '#lib/tool/player/eq';

	type Props = {
		bands: number[];
		onBandChange: (index: number, value: number) => void;
	};

	let { bands, onBandChange }: Props = $props();

	function formatFreq(hz: number): string {
		return hz >= 1000 ? `${hz / 1000}k` : String(hz);
	}

	function formatDb(db: number): string {
		return db > 0 ? `+${db}` : String(db);
	}
</script>

<div class="eq-bands wash-panel p-4">
	<div class="mb-3 flex justify-between px-1 text-[10px] text-base-content/50">
		<span>+12 dB</span>
		<span>0 dB</span>
		<span>-12 dB</span>
	</div>

	<div class="eq-bands-scroll flex min-h-44 items-end justify-center gap-1 overflow-x-auto pb-1 sm:gap-2">
		{#each bands as gain, i (i)}
			<div class="eq-band flex w-9 shrink-0 flex-col items-center gap-1 sm:w-10">
				<span
					class="eq-band-db min-h-[14px] text-[10px] tabular-nums text-base-content/70"
					aria-hidden="true"
				>
					{formatDb(gain)}
				</span>

				<div class="eq-band-track relative flex h-36 w-full items-center justify-center">
					<div
						class="pointer-events-none absolute inset-x-1 top-1/2 h-px -translate-y-1/2 bg-base-content/25"
						aria-hidden="true"
					></div>
					<input
						type="range"
						class="range range-primary range-xs range-vertical eq-band-slider cursor-pointer"
						min="-12"
						max="12"
						step="1"
						value={gain}
						aria-label="{EQ_FREQS[i]} hertz band, {formatDb(gain)} decibels"
						oninput={(e) => onBandChange(i, Number((e.currentTarget as HTMLInputElement).value))}
					/>
				</div>

				<span class="text-[9px] text-base-content/50">{formatFreq(EQ_FREQS[i])}</span>
			</div>
		{/each}
	</div>
</div>
