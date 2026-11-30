<script lang="ts">
	import CharacterForm from '$lib/components/CharacterForm.svelte';

	let { data, form } = $props();
</script>

<h1>Neuer Charakter{data.owner.self ? '' : ` für ${data.owner.displayName}`}</h1>

<CharacterForm config={data.config} values={form?.values} errors={form?.errors} submitLabel="Erstellen"
	cancelHref={data.owner.self ? '/persos' : '/admin'}
	mainStatus={data.mainName ? 'reroll' : 'first'}
	mainName={data.mainName}
/>
