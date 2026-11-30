<script lang="ts">
	import DiscordForm from '$lib/components/DiscordForm.svelte';

	let { data, form } = $props();
</script>

<p>
	Die Spieler melden sich mit ihrem Discord-Konto an, und die Seite prüft, ob sie Mitglieder des Gildenservers sind.
	Dafür braucht es eine kostenlose Discord-Anwendung, die einmal erstellt wird.
</p>

<DiscordForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	redirectUrl={data.redirectUrl}
	submitLabel="Prüfen und weiter"
	skippable
/>
