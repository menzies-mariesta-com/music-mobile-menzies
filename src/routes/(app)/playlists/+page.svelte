<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import {
		listPlaylists,
		createPlaylist,
		deletePlaylist
	} from '#lib/tool/db/repository';
	import type { PlaylistRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	let playlists = $state<PlaylistRow[]>([]);
	let name = $state('');
	let kind = $state<'manual' | 'smart'>('manual');

	async function refresh() {
		playlists = await listPlaylists();
	}

	onMount(() => void refresh());

	async function add() {
		if (!name.trim()) return;
		await createPlaylist(name.trim(), kind);
		name = '';
		await refresh();
	}

	async function remove(id: string) {
		await deletePlaylist(id);
		await refresh();
	}
</script>

<svelte:head>
	<title>Playlists · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Playlists" />
	{/snippet}

	<div class="wash-panel mb-4 space-y-2 p-3">
	<label class="form-control">
		<span class="label-text">Name<span class="align-top text-sm leading-none text-error" aria-hidden="true">*</span></span>
		<input class="input input-bordered cursor-text" bind:value={name} required />
	</label>
	<select class="select select-bordered cursor-pointer" bind:value={kind}>
		<option value="manual">Manual</option>
		<option value="smart">Smart</option>
	</select>
	<button type="button" class="btn btn-primary cursor-pointer ripple" onclick={() => void add()}>
		<Plus class="h-4 w-4" /> Create
	</button>
</div>

<ul class="space-y-1">
	{#each playlists as pl}
		<li class="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-primary/15">
			<a class="min-w-0 flex-1 cursor-pointer font-medium" href="/playlist/{pl.id}">
				{pl.name}
				<span class="text-xs text-base-content/50"> · {pl.kind}</span>
			</a>
			<div class="tooltip tooltip-error tooltip-left" data-tip="Delete">
				<button
					type="button"
					class="btn btn-ghost btn-square btn-xs btn-error cursor-pointer"
					aria-label="Delete"
					onclick={() => void remove(pl.id)}
				>
					<Trash2 class="h-4 w-4" />
				</button>
			</div>
		</li>
	{/each}
</ul>
{#if !playlists.length}
	<p class="text-sm text-base-content/55">Create a playlist to get started.</p>
{/if}
</AppPage>
