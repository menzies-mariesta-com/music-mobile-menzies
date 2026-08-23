<script lang="ts">
	import { page } from '$app/stores';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';

	const tabs = [
		{ href: '/library/songs', label: 'Songs' },
		{ href: '/library/albums', label: 'Albums' },
		{ href: '/library/artists', label: 'Artists' },
		{ href: '/library/genres', label: 'Genres' },
		{ href: '/library/folders', label: 'Folders' },
		{ href: '/library/years', label: 'Years' }
	];

	let { children } = $props();
</script>

<AppPage>
	{#snippet bar()}
		<AppBar title="Library">
			{#snippet below()}
				<nav class="flex gap-1 overflow-x-auto pb-0.5" aria-label="Library sections">
					{#each tabs as tab (tab.href)}
						{@const on = $page.url.pathname === tab.href}
						<a
							href={tab.href}
							class="btn btn-sm min-h-10 shrink-0 cursor-pointer shadow-none {on
								? 'btn-primary'
								: 'btn-ghost'}"
							aria-current={on ? 'page' : undefined}
						>
							{tab.label}
						</a>
					{/each}
				</nav>
			{/snippet}
		</AppBar>
	{/snippet}
	{@render children()}
</AppPage>
