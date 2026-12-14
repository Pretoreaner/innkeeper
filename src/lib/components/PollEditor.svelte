<script lang="ts" module>
	export interface EditorQuestion {
		text: string;
		multiple: boolean;
		options: string[];
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';

	// Éditeur des questions d'un sondage : rempli dans la page, envoyé en JSON dans le champ caché
	// « questions ». Le serveur refait tous les contrôles.
	let { initial = [], locked = false, maxQuestions = 20, maxOptions = 12 }: { initial?: EditorQuestion[]; locked?: boolean; maxQuestions?: number; maxOptions?: number } =
		$props();

	const blank = (): EditorQuestion => ({ text: '', multiple: false, options: ['', ''] });
	// Questions de départ lues une fois : l'éditeur garde ensuite sa propre copie.
	let questions = $state<EditorQuestion[]>(untrack(() => (initial.length ? structuredClone(initial) : [blank()])));
	const json = $derived(JSON.stringify(questions.map((q) => ({ ...q, options: q.options.map((o) => o.trim()).filter(Boolean) }))));

	function move(i: number, by: number) {
		const [q] = questions.splice(i, 1);
		questions.splice(i + by, 0, q);
	}
</script>

{#if locked}
	<div class="locked">
		<p class="muted">Ce sondage a déjà des réponses : ses questions ne changent plus.</p>
		<ol>
			{#each questions as q, i (i)}
				<li>{q.text} <span class="muted">({q.multiple ? 'plusieurs réponses' : 'une réponse'} : {q.options.join(' · ')})</span></li>
			{/each}
		</ol>
	</div>
{:else}
	<input type="hidden" name="questions" value={json} />
	<div class="questions">
		{#each questions as q, i (i)}
			<fieldset class="question">
				<legend>Question {i + 1}</legend>
				<div class="head">
					<input id="q{i}-text" aria-label="Question {i + 1}" bind:value={q.text} maxlength="200" placeholder="Ex. : Combien de raids par semaine ?" required />
					<div class="tools">
						<button type="button" class="secondary small" disabled={i === 0} onclick={() => move(i, -1)} aria-label="Monter la question {i + 1}">▲</button>
						<button type="button" class="secondary small" disabled={i === questions.length - 1} onclick={() => move(i, 1)} aria-label="Descendre la question {i + 1}"
							>▼</button
						>
						<button type="button" class="secondary small" disabled={questions.length === 1} onclick={() => questions.splice(i, 1)}>Retirer</button>
					</div>
				</div>
				<div class="kind">
					<label class="choice"><input type="radio" name="kind-{i}" checked={!q.multiple} onchange={() => (q.multiple = false)} /> Une seule réponse</label>
					<label class="choice"><input type="radio" name="kind-{i}" checked={q.multiple} onchange={() => (q.multiple = true)} /> Plusieurs réponses possibles</label>
				</div>
				<ul class="options">
					{#each q.options as _, k (k)}
						<li>
							<span class="mark" aria-hidden="true">{q.multiple ? '☐' : '○'}</span>
							<input id="q{i}-o{k}" aria-label="Réponse {k + 1} de la question {i + 1}" bind:value={q.options[k]} maxlength="100" placeholder="Réponse {k + 1}" />
							<button type="button" class="secondary small" disabled={q.options.length <= 2} onclick={() => q.options.splice(k, 1)} aria-label="Retirer la réponse {k + 1}">✕</button>
						</li>
					{/each}
				</ul>
				{#if q.options.length < maxOptions}
					<button type="button" class="secondary small" onclick={() => q.options.push('')}>Ajouter une réponse</button>
				{/if}
			</fieldset>
		{/each}
		{#if questions.length < maxQuestions}
			<button type="button" class="secondary" onclick={() => questions.push(blank())}>Ajouter une question</button>
		{/if}
	</div>
{/if}

<style>
	.questions {
		display: grid;
		gap: 1rem;
		justify-items: start;
	}
	.question {
		display: grid;
		gap: 0.625rem;
		justify-self: stretch;
		margin: 0;
		padding: 0.875rem 1rem 1rem;
		border: 1px solid var(--border);
		border-radius: 0.5rem;
	}
	legend {
		padding: 0 0.25rem;
		font-family: var(--font-body);
		font-size: 0.9375rem;
		font-weight: 600;
		text-transform: none;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.head input {
		flex: 1 1 16rem;
	}
	.tools {
		display: flex;
		gap: 0.25rem;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-weight: 400;
	}
	.kind {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
	}
	.question > button {
		justify-self: start;
	}
	.options {
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.options li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.options input {
		flex: 1;
	}
	.mark {
		width: 1rem;
		color: var(--muted);
		text-align: center;
	}
	.locked ol {
		margin: 0.25rem 0 0;
		padding-left: 1.25rem;
	}
</style>
