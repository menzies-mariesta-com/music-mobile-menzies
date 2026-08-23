<script lang="ts">
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import { recentPlayed, mostPlayed } from '#lib/store/state/play-stats';

	/** Cap list length for compact surfaces. Default matches Home. */
	let { limit = 12 }: { limit?: number } = $props();

	const recent = $derived($recentPlayed.slice(0, limit));
	const top = $derived($mostPlayed.slice(0, limit));

	type StatsTab = 'recent' | 'most';
	let activeTab = $state<StatsTab>('recent');
</script>

<section class="mb-6">
	<div role="tablist" class="tabs tabs-box mb-3 w-full">
		<button
			type="button"
			role="tab"
			class="tab flex-1 cursor-pointer"
			class:tab-active={activeTab === 'recent'}
			aria-selected={activeTab === 'recent'}
			onclick={() => (activeTab = 'recent')}
		>
			Recently played
		</button>
		<button
			type="button"
			role="tab"
			class="tab flex-1 cursor-pointer"
			class:tab-active={activeTab === 'most'}
			aria-selected={activeTab === 'most'}
			onclick={() => (activeTab = 'most')}
		>
			Most played
		</button>
	</div>

	{#if activeTab === 'recent'}
		{#if recent.length}
			{#each recent as track, i (track.id)}
				<TrackListItem {track} index={i} tracks={recent} />
			{/each}
		{:else}
			<p class="text-sm text-base-content/55">Play something to fill this list.</p>
		{/if}
	{:else if top.length}
		{#each top as track, i (track.id)}
			<TrackListItem {track} index={i} tracks={top} />
		{/each}
	{:else}
		<p class="text-sm text-base-content/55">Play counts will show up here.</p>
	{/if}
</section>
