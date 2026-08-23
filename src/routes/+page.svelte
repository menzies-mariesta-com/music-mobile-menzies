<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	onMount(() => {
		void goto('/home', { replaceState: true });
	});
</script>

<p class="p-8 text-center text-base-content/60">Loading Menzies Music…</p>
