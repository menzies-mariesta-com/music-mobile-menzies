<script lang="ts">
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import ThemeSwitcher from '#lib/components/appearance/ThemeSwitcher.svelte';
	import BrushSwitcher from '#lib/components/appearance/BrushSwitcher.svelte';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
</script>

<svelte:head>
	<title>Appearance · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Appearance" subtitle="Pigments, brushes, light and dark" />
	{/snippet}

	<p class="mb-6 text-sm text-base-content/65">
	All Wash pigments and brushes. Pick what feels right for your listening session.
</p>
<div class="space-y-8">
	<ThemeSwitcher />
	<BrushSwitcher />
</div>
</AppPage>
