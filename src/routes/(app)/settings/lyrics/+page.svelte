<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { getSettings, updateSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let lyricsOnline = $state(true);

	onMount(async () => {
		lyricsOnline = (await getSettings()).lyricsOnline;
	});
</script>

<svelte:head>
	<title>Lyrics · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Lyrics" />
	{/snippet}

	<label class="wash-panel flex cursor-pointer items-center justify-between p-4">
	<span>
		<span class="font-medium">Fetch online lyrics</span>
		<p class="text-sm text-base-content/55">Uses LRCLIB when a local .lrc is missing.</p>
	</span>
	<input
		type="checkbox"
		class="toggle toggle-primary cursor-pointer"
		bind:checked={lyricsOnline}
		onchange={() => void updateSettings({ lyricsOnline })}
	/>
</label>
</AppPage>
