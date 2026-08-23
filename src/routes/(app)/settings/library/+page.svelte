<script lang="ts">
	import { onMount } from 'svelte';
	import AppBar from '#lib/components/shell/AppBar.svelte';
	import AppPage from '#lib/components/shell/AppPage.svelte';
	import { pickMusicFolder, getPersistedFolder } from '#lib/tool/library/folder';
	import { scanLibrary, type ScanProgress } from '#lib/tool/library/scanner';
	import { getSettings } from '#lib/tool/db/repository';
	import { APP_DISPLAY_NAME } from '#lib/tool/paths';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';

	let label = $state<string | null>(null);
	let scanning = $state(false);
	let progress = $state<ScanProgress | null>(null);
	let lastResult = $state<{ n: number; message: string } | null>(null);
	let toast = $state<{ type: 'success' | 'error'; msg: string } | null>(null);

	onMount(async () => {
		const f = await getPersistedFolder();
		label = f?.label ?? (await getSettings()).libraryFolderLabel;
	});

	async function pick() {
		const f = await pickMusicFolder();
		if (!f) return;
		label = f.label;
		await runScan();
	}

	async function runScan() {
		scanning = true;
		toast = null;
		lastResult = null;
		progress = { phase: 'listing', current: 0, total: 0, message: 'Starting scan…' };
		try {
			const n = await scanLibrary('folder_primary', (p) => (progress = p));
			const message =
				progress?.message ||
				(n === 0
					? 'No audio tracks found in that folder.'
					: `Indexed ${n} tracks.`);
			lastResult = { n, message };
			if (n > 0) {
				toast = { type: 'success', msg: message };
			} else {
				toast = {
					type: 'error',
					msg: message || 'Scan finished with 0 tracks. Check the folder contains audio files.'
				};
			}
		} catch (e) {
			const msg = e instanceof Error ? e.message : 'Scan failed';
			lastResult = { n: 0, message: msg };
			progress = { phase: 'error', current: 0, total: 0, message: msg };
			toast = { type: 'error', msg };
		} finally {
			scanning = false;
		}
	}
</script>

<svelte:head>
	<title>Library · {APP_DISPLAY_NAME}</title>
</svelte:head>

<AppPage>
	{#snippet bar()}
		<AppBar title="Library" subtitle="Folder pick and scan" />
	{/snippet}

	<div class="wash-panel space-y-3 p-4">
	<p class="text-sm">
		Current folder: <strong>{label || 'None selected'}</strong>
	</p>
	<button type="button" class="btn btn-primary cursor-pointer ripple" onclick={() => void pick()} disabled={scanning}>
		<FolderOpen class="h-4 w-4" /> Choose music folder
	</button>
	<button
		type="button"
		class="btn btn-secondary cursor-pointer"
		onclick={() => void runScan()}
		disabled={scanning || !label}
	>
		<RefreshCw class="h-4 w-4 {scanning ? 'animate-spin' : ''}" /> Rescan
	</button>
	{#if progress && (scanning || progress.phase === 'error' || progress.phase === 'done')}
		<p class="text-xs text-base-content/60">
			{#if progress.message}
				{progress.message}
			{:else}
				{progress.phase}: {progress.current}/{progress.total}
			{/if}
			{#if progress.fileName && scanning}
				· {progress.fileName}
			{/if}
		</p>
		{#if scanning && progress.phase !== 'error'}
			<progress
				class="progress progress-primary w-full"
				value={progress.current}
				max={Math.max(progress.total, 1)}
			></progress>
		{/if}
	{/if}
	{#if lastResult && !scanning}
		<p
			class="text-sm {lastResult.n > 0 ? 'text-success' : 'text-error'}"
			role="status"
		>
			{lastResult.message}
		</p>
	{/if}
</div>

{#if toast}
	<div class="toast toast-end toast-bottom z-[100]">
		<div class="alert {toast.type === 'success' ? 'alert-success' : 'alert-error'} shadow-lg">
			{#if toast.type === 'success'}
				<CircleCheck class="h-5 w-5" />
			{:else}
				<CircleX class="h-5 w-5" />
			{/if}
			<span>{toast.msg}</span>
		</div>
	</div>
{/if}
</AppPage>
