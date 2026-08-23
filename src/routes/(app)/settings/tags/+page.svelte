<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { listTracks, setTrackStats, getSettings } from '#lib/tool/db/repository';
	import { lookupMusicBrainz } from '#lib/tool/player/metadata-lookup';
	import { fetchOnlineArtwork } from '#lib/tool/library/artwork';
	import type { TrackRow } from '#lib/tool/db/types';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';

	let tracks = $state<TrackRow[]>([]);
	let trackId = $state('');
	let title = $state('');
	let artistName = $state('');
	let albumName = $state('');
	let genre = $state('');
	let year = $state('');
	let toast = $state<string | null>(null);

	onMount(async () => {
		tracks = await listTracks();
	});

	function loadTrack() {
		const t = tracks.find((x) => x.id === trackId);
		if (!t) return;
		title = t.title;
		artistName = t.artistName || '';
		albumName = t.albumName || '';
		genre = t.genre || '';
		year = t.year != null ? String(t.year) : '';
	}

	async function save() {
		if (!trackId) return;
		await setTrackStats(trackId, {
			title,
			artistName: artistName || null,
			albumName: albumName || null,
			genre: genre || null,
			year: year ? Number(year) : null
		});
		toast = 'Tags updated in library';
		tracks = await listTracks();
		setTimeout(() => (toast = null), 2500);
	}

	async function lookup() {
		const s = await getSettings();
		if (!s.metadataOnline) {
			toast = 'Online metadata is disabled';
			return;
		}
		const result = await lookupMusicBrainz(artistName || 'Unknown', title);
		if (!result) {
			toast = 'No MusicBrainz match';
			return;
		}
		if (result.title) title = result.title;
		if (result.artist) artistName = result.artist;
		if (result.album) albumName = result.album;
		if (result.genre) genre = result.genre;
		if (result.year) year = String(result.year);
		if (result.artist && result.album) {
			const key = await fetchOnlineArtwork(result.artist, result.album);
			if (key && trackId) await setTrackStats(trackId, { artworkKey: key });
		}
		toast = 'Lookup applied (review and save)';
	}
</script>

<svelte:head>
	<title>Tag editor · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Edit tags" subtitle="Metadata and MusicBrainz" />
	{/snippet}

	<div class="wash-panel space-y-3 p-4">
	<label class="form-control">
		<span class="label-text"
			>Track<span class="align-top text-sm leading-none text-error" aria-hidden="true">*</span></span
		>
		<select
			class="select select-bordered cursor-pointer"
			bind:value={trackId}
			onchange={loadTrack}
			required
		>
			<option value="">Select…</option>
			{#each tracks as t}
				<option value={t.id}>{t.title} · {t.artistName}</option>
			{/each}
		</select>
	</label>
	<label class="form-control">
		<span class="label-text"
			>Title<span class="align-top text-sm leading-none text-error" aria-hidden="true">*</span></span
		>
		<input class="input input-bordered cursor-text" bind:value={title} required />
	</label>
	<label class="form-control">
		<span class="label-text">Artist</span>
		<input class="input input-bordered cursor-text" bind:value={artistName} />
	</label>
	<label class="form-control">
		<span class="label-text">Album</span>
		<input class="input input-bordered cursor-text" bind:value={albumName} />
	</label>
	<label class="form-control">
		<span class="label-text">Genre</span>
		<input class="input input-bordered cursor-text" bind:value={genre} />
	</label>
	<label class="form-control">
		<span class="label-text">Year</span>
		<input class="input input-bordered cursor-text" bind:value={year} />
	</label>
	<div class="flex flex-wrap gap-2">
		<button type="button" class="btn btn-primary cursor-pointer" onclick={() => void save()}>Save</button>
		<button type="button" class="btn btn-secondary cursor-pointer" onclick={() => void lookup()}
			>MusicBrainz lookup</button
		>
	</div>
</div>

{#if toast}
	<div class="toast toast-end toast-bottom z-[100]">
		<div class="alert alert-success shadow-lg"><span>{toast}</span></div>
	</div>
{/if}
</AppPage>
