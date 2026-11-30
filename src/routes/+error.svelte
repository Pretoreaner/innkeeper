<script lang="ts">
	import { page } from '$app/state';

	// Les messages d'erreur du site sont déjà en français ; ceux de SvelteKit (« Not Found »,
	// « Internal Error ») sont remplacés par une explication.
	const status = $derived(page.status);
	const message = $derived.by(() => {
		const raw = page.error?.message ?? '';
		if (status === 404 && (!raw || raw === 'Not Found')) return 'Diese Seite gibt es nicht (mehr).';
		if (status >= 500 && (!raw || raw === 'Internal Error')) return 'Ein unerwarteter Fehler ist aufgetreten. Versuche es gleich noch einmal; wenn er wieder auftritt, sag einem Offizier Bescheid.';
		return raw;
	});
	const title = $derived(status === 404 ? 'Seite nicht gefunden' : status === 403 ? 'Zugriff beschränkt' : status >= 500 ? 'Hoppla, ein Problem' : 'Fehler');
</script>

<svelte:head><title>{title}</title></svelte:head>

<section class="card error-page">
	<p class="code">{status}</p>
	<h1>{title}</h1>
	<p>{message}</p>
	<div class="row">
		{#if status >= 500}<button onclick={() => location.reload()}>Erneut versuchen</button>{/if}
		<a class="button secondary" href="/">Zurück zur Startseite</a>
	</div>
</section>

<style>
	.error-page {
		max-width: 36rem;
		margin: 2rem auto;
		display: grid;
		gap: 0.75rem;
	}
	.code {
		margin: 0;
		font-size: 0.9rem;
		color: var(--muted);
		letter-spacing: 0.08em;
	}
	h1 {
		margin: 0;
		color: var(--gold);
	}
	p {
		margin: 0;
	}
	.row {
		margin-top: 0.5rem;
	}
</style>
