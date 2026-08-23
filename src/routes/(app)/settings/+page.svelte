<script lang="ts">
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	const links = [
		{ href: '/settings/library', label: 'Library & scan', desc: 'Folder pick, rescan' },
		{ href: '/settings/appearance', label: 'Appearance', desc: 'Pigments, brushes, light/dark' },
		{ href: '/settings/eq', label: 'Equalizer & playback', desc: 'EQ, crossfade, gapless' },
		{ href: '/settings/tags', label: 'Tag editor', desc: 'Edit metadata, MusicBrainz lookup' },
		{ href: '/settings/lyrics', label: 'Lyrics', desc: 'Online lyrics fetch' },
		{ href: '/settings/scrobble', label: 'Scrobbling', desc: 'Last.fm, ListenBrainz' },
		{ href: '/settings/cast', label: 'Casting', desc: 'Chromecast / AirPlay' },
		{ href: '/settings/about', label: 'About', desc: 'Version and paths' }
	];
</script>

<svelte:head>
	<title>Settings · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Settings" />
	{/snippet}

	<ul class="space-y-2">
	{#each links as link}
		<li>
			<a
				href={link.href}
				class="wash-panel flex cursor-pointer flex-col px-4 py-3 hover:bg-primary/15"
			>
				<span class="font-semibold">{link.label}</span>
				<span class="text-sm text-base-content/55">{link.desc}</span>
			</a>
		</li>
	{/each}
</ul>
</AppPage>
