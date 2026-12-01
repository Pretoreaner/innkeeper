<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import RichText from '$lib/components/RichText.svelte';

	let { data } = $props();
	const dayFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'long' });
</script>

<svelte:head><title>Gildenregeln und Satzung · {data.config.guild.name}</title></svelte:head>

<div class="page-head"><h1>Gildenregeln und Satzung</h1></div>

<article class="card charter">
	{#if data.charter}
		<RichText text={data.charter.text} document />
		{#if data.charter.updatedAt}
			<p class="muted updated">Aktualisiert am {dayFormat.format(data.charter.updatedAt)}.</p>
		{/if}
	{:else}
		<p class="muted">Die Gilde hat ihre Gildenregeln noch nicht veröffentlicht.</p>
	{/if}
</article>

<style>
	.charter {
		padding: 2rem clamp(1.25rem, 3vw, 2.5rem);
	}
	.updated {
		margin: 1.5rem 0 0;
		font-size: 0.85rem;
	}
</style>
