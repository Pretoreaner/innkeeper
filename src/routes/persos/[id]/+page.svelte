<script lang="ts">
	import CharacterForm from '$lib/components/CharacterForm.svelte';
	import HomonymWarning from '$lib/components/HomonymWarning.svelte';
	import { fullName } from '$lib/labels';

	let { data, form } = $props();
</script>

<h1>{fullName(data.character)} bearbeiten</h1>

<HomonymWarning homonyms={data.homonyms} viewerId={data.character.userId} />

{#if form?.message}<p class="notice bad">{form.message}</p>{/if}

<CharacterForm
	config={data.config}
	values={form?.values ?? data.character}
	errors={form?.errors}
	action="?/save"
	submitLabel="Speichern"
	cancelHref={data.character.userId === data.user?.id ? '/persos' : '/admin'}
	mainStatus={data.character.isMain ? 'current' : 'reroll'}
	mainName={data.mainName}
/>

<form
	method="POST"
	action="?/delete"
	class="delete"
	onsubmit={(e) => {
		if (!window.confirm(`${data.character.name} löschen?`)) e.preventDefault();
	}}
>
	<button class="danger">Diesen Charakter löschen</button>
</form>

<style>
	.delete {
		margin-top: 1.5rem;
	}
</style>
