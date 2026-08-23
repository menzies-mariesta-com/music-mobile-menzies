<script lang="ts">
	import {
		listBrushPresets,
		applyBrushSelection,
		readStoredBrush
	} from '#lib/store/local-storage/theme';

	const brushes = listBrushPresets();
	let current = $state(readStoredBrush());

	function select(id: string) {
		current = applyBrushSelection(id);
	}
</script>

<section class="space-y-3">
	<h3 class="text-sm font-semibold text-base-content/70">Brush ({brushes.length})</h3>
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
		{#each brushes as brush}
			<button
				type="button"
				class="cursor-pointer rounded-xl border px-3 py-2 text-left transition {current === brush.id
					? 'border-primary bg-primary/15 ring-2 ring-primary/30'
					: 'border-ink-border/40 hover:bg-base-200'}"
				onclick={() => select(brush.id)}
				aria-pressed={current === brush.id}
			>
				<p class="text-sm font-medium">{brush.name}</p>
				<p class="text-[10px] text-base-content/50 capitalize">{brush.group} · {brush.family}</p>
			</button>
		{/each}
	</div>
</section>
