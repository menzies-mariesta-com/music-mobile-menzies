<script lang="ts">
	import { page } from '$app/stores';
	import Home from '@lucide/svelte/icons/house';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Library from '@lucide/svelte/icons/library';
	import ListMusic from '@lucide/svelte/icons/list-music';
	import Settings from '@lucide/svelte/icons/settings';

	const items = [
		{ href: '/home', label: 'Home', Icon: Home },
		{ href: '/queue', label: 'Queue', Icon: ListOrdered },
		{ href: '/library/songs', label: 'Library', Icon: Library },
		{ href: '/playlists', label: 'Playlists', Icon: ListMusic },
		{ href: '/settings', label: 'Settings', Icon: Settings }
	] as const;

	function active(href: string, path: string) {
		if (href === '/library/songs') return path.startsWith('/library') || path.startsWith('/album') || path.startsWith('/artist');
		if (href === '/playlists') return path.startsWith('/playlist');
		if (href === '/settings') return path.startsWith('/settings');
		return path === href || path.startsWith(href + '/');
	}
</script>

<nav
	class="w-full border-t border-ink-border/60 bg-base-100/90 backdrop-blur-md"
	style="padding-bottom: var(--safe-bottom)"
	aria-label="Main"
>
	<ul class="flex w-full items-stretch justify-between px-1">
		{#each items as item (item.href)}
			{@const on = active(item.href, $page.url.pathname)}
			<li class="flex-1">
				<a
					href={item.href}
					class="flex cursor-pointer flex-col items-center gap-0.5 py-2 text-[10px] font-medium {on
						? 'text-primary'
						: 'text-base-content/60'}"
					aria-label={item.label}
					aria-current={on ? 'page' : undefined}
				>
					<item.Icon class="h-5 w-5" aria-hidden="true" />
					<span>{item.label}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>
