<script lang="ts">
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { APP_DISPLAY_NAME, CAPACITOR_APP_ID, MENZIES_FOLDER, PATHS } from '#lib/tool/paths';
</script>

<svelte:head>
	<title>About · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="About" />
	{/snippet}

	<div class="wash-panel space-y-2 p-4 text-sm">
	<p><strong>{APP_DISPLAY_NAME}</strong> 0.1.0</p>
	<p>App ID: <code class="text-xs">{CAPACITOR_APP_ID}</code></p>
	<p>Data folder: <code class="text-xs">{MENZIES_FOLDER}</code></p>
	<p>DB path: <code class="text-xs">{PATHS.db}</code></p>
	<p>Pins: <code class="text-xs">{PATHS.pins}</code></p>
	<p class="pt-2 text-base-content/60">
		Personal local player. Wash UI pigments and brushes. Capacitor for Android and iOS. No cloud
		account required.
	</p>
	<p class="text-base-content/60">
		Formats: mp3, aac, flac, wav, ogg, m4a, opus (device codec support varies). Prefer SAF / Files
		folder access; no broad all-files permission.
	</p>
</div>
</AppPage>
