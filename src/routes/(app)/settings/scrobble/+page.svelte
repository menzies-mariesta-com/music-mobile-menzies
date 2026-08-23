<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { getSettings, updateSettings } from '#lib/tool/db/repository';
	import { flushScrobbleQueue } from '#lib/tool/player/scrobble';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let scrobbleEnabled = $state(false);
	let lastFmUser = $state('');
	let lastFmSessionKey = $state('');
	let listenBrainzToken = $state('');
	let toast = $state<string | null>(null);

	onMount(async () => {
		const s = await getSettings();
		scrobbleEnabled = s.scrobbleEnabled;
		lastFmUser = s.lastFmUser || '';
		lastFmSessionKey = s.lastFmSessionKey || '';
		listenBrainzToken = s.listenBrainzToken || '';
	});

	async function save() {
		await updateSettings({
			scrobbleEnabled,
			lastFmUser: lastFmUser || null,
			lastFmSessionKey: lastFmSessionKey || null,
			listenBrainzToken: listenBrainzToken || null
		});
		toast = 'Scrobble settings saved';
		setTimeout(() => (toast = null), 2500);
	}
</script>

<svelte:head>
	<title>Scrobbling · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Scrobbling" subtitle="Last.fm and ListenBrainz" />
	{/snippet}

	<div class="wash-panel space-y-3 p-4">
	<label class="flex cursor-pointer items-center justify-between">
		<span>Enable scrobbling</span>
		<input type="checkbox" class="toggle toggle-primary cursor-pointer" bind:checked={scrobbleEnabled} />
	</label>
	<label class="form-control">
		<span class="label-text">Last.fm username</span>
		<input class="input input-bordered cursor-text" bind:value={lastFmUser} />
	</label>
	<label class="form-control">
		<span class="label-text">Last.fm session key</span>
		<input class="input input-bordered cursor-text" type="password" bind:value={lastFmSessionKey} />
	</label>
	<label class="form-control">
		<span class="label-text">ListenBrainz token</span>
		<input class="input input-bordered cursor-text" type="password" bind:value={listenBrainzToken} />
	</label>
	<button type="button" class="btn btn-primary cursor-pointer" onclick={() => void save()}>Save</button>
	<button type="button" class="btn btn-ghost cursor-pointer" onclick={() => void flushScrobbleQueue()}
		>Flush queue</button
	>
</div>

{#if toast}
	<div class="toast toast-end toast-bottom z-[100]">
		<div class="alert alert-success shadow-lg"><span>{toast}</span></div>
	</div>
{/if}
</AppPage>
