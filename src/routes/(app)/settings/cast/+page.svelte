<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { getCastState, initCast, openCastPicker, type CastState } from '#lib/tool/player/cast';
	import { getSettings, updateSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let castInfo = $state<CastState>(getCastState());
	let castEnabled = $state(true);

	onMount(async () => {
		castEnabled = (await getSettings()).castEnabled;
		castInfo = await initCast();
	});
</script>

<svelte:head>
	<title>Casting · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Casting" />
	{/snippet}

	<div class="wash-panel space-y-3 p-4">
	<label class="flex cursor-pointer items-center justify-between">
		<span>Enable cast controls</span>
		<input
			type="checkbox"
			class="toggle toggle-primary cursor-pointer"
			bind:checked={castEnabled}
			onchange={() => void updateSettings({ castEnabled })}
		/>
	</label>
	<p class="text-sm text-base-content/65">{castInfo.message}</p>
	<p class="text-xs text-base-content/50">
		Available: {castInfo.available ? 'yes' : 'no'} · Connected: {castInfo.connected ? 'yes' : 'no'}
		{#if castInfo.deviceName}· {castInfo.deviceName}{/if}
	</p>
	<button type="button" class="btn btn-primary cursor-pointer" onclick={() => void openCastPicker()}
		>Open cast picker</button
	>
</div>
</AppPage>
