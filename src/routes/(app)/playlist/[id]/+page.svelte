<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import TrackListItem from '#lib/components/library/TrackListItem.svelte';
	import {
		getPlaylist,
		playlistTracks,
		evaluateSmartPlaylist,
		getSmartRules,
		setSmartRules,
		addToPlaylist,
		listTracks
	} from '#lib/tool/db/repository';
	import { playTracks } from '#lib/store/state/player';
	import type { PlaylistRow, SmartPlaylistRule, TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let playlist = $state<PlaylistRow | null>(null);
	let tracks = $state<TrackRow[]>([]);
	let rules = $state<SmartPlaylistRule[]>([]);
	let field = $state<SmartPlaylistRule['field']>('genre');
	let op = $state<SmartPlaylistRule['op']>('eq');
	let value = $state('');
	let addTrackId = $state('');

	async function refresh() {
		const id = $page.params.id!;
		playlist = await getPlaylist(id);
		if (!playlist) return;
		if (playlist.kind === 'smart') {
			rules = await getSmartRules(id);
			tracks = await evaluateSmartPlaylist(id);
		} else {
			tracks = await playlistTracks(id);
		}
	}

	onMount(() => void refresh());

	async function saveRule() {
		if (!playlist || !value.trim()) return;
		const next = [...rules.map(({ field, op, value }) => ({ field, op, value })), { field, op, value }];
		await setSmartRules(playlist.id, next);
		value = '';
		await refresh();
	}

	async function addSong() {
		if (!playlist || !addTrackId) return;
		await addToPlaylist(playlist.id, addTrackId);
		addTrackId = '';
		await refresh();
	}

	let allTracks = $state<TrackRow[]>([]);
	onMount(async () => {
		allTracks = await listTracks();
	});
</script>

<svelte:head>
	<title>{playlist?.name || 'Playlist'} · {APP_DISPLAY_NAME}</title>
</svelte:head>

{#if playlist}
	<AppPage>
		{#snippet bar()}
			<AppBar title={playlist.name} subtitle="{playlist.kind} · {tracks.length} songs" />
		{/snippet}
		<header class="mb-4">
		<button
			type="button"
			class="btn btn-primary cursor-pointer ripple"
			onclick={() => void playTracks(tracks, 0)}
			disabled={!tracks.length}>Play</button
		>
	</header>

	{#if playlist.kind === 'smart'}
		<div class="wash-panel mb-4 space-y-2 p-3">
			<h2 class="card-title text-sm font-bold text-primary">Smart rules</h2>
			<select class="select select-bordered select-sm cursor-pointer" bind:value={field}>
				{#each ['genre', 'year', 'rating', 'playCount', 'artist', 'album', 'favorite', 'lastPlayed'] as f}
					<option value={f}>{f}</option>
				{/each}
			</select>
			<select class="select select-bordered select-sm cursor-pointer" bind:value={op}>
				{#each ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'before', 'after'] as o}
					<option value={o}>{o}</option>
				{/each}
			</select>
			<input class="input input-bordered input-sm cursor-text" bind:value={value} placeholder="Value" />
			<button type="button" class="btn btn-secondary btn-sm cursor-pointer" onclick={() => void saveRule()}
				>Add rule</button
			>
			<ul class="text-xs text-base-content/70">
				{#each rules as r}
					<li>{r.field} {r.op} {r.value}</li>
				{/each}
			</ul>
		</div>
	{:else}
		<div class="wash-panel mb-4 flex gap-2 p-3">
			<select class="select select-bordered select-sm flex-1 cursor-pointer" bind:value={addTrackId}>
				<option value="">Add song…</option>
				{#each allTracks as t}
					<option value={t.id}>{t.title} · {t.artistName}</option>
				{/each}
			</select>
			<button type="button" class="btn btn-primary btn-sm cursor-pointer" onclick={() => void addSong()}
				>Add</button
			>
		</div>
	{/if}

	{#each tracks as track, i}
		<TrackListItem {track} index={i} tracks={tracks} />
	{/each}
	</AppPage>
{:else}
	<AppPage>
		{#snippet bar()}
			<AppBar title="Playlist" />
		{/snippet}
		<p class="text-sm text-base-content/55">Playlist not found.</p>
	</AppPage>
{/if}
