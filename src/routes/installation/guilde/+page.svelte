<script lang="ts">
	import GuildForm from '$lib/components/GuildForm.svelte';

	let { data, form } = $props();
</script>

<p>
	Letzter Schritt: Stelle deine Gilde vor. Alles bleibt danach in der Verwaltung änderbar, und diese Angaben
	füllen die öffentliche Seite.
</p>

<GuildForm values={form?.values} errors={form?.errors} timezones={data.timezones} submitLabel="Installation abschließen" />
