<script lang="ts">
	import ArmoryLink from '$lib/components/ArmoryLink.svelte';
	import ClassEmblem from '$lib/components/ClassEmblem.svelte';
	import { className, classColor, raceName, specRole } from '$lib/labels';
	import type { Role } from '$lib/roles';
	import type { ComponentProps, Snippet } from 'svelte';

	// En-tête d'un perso : emblème de classe et de rôle, nom dans la couleur de la classe, puis niveau, race, classe et spé.
	type Config = ComponentProps<typeof ClassEmblem>['cfg'];
	let {
		cfg,
		character: c,
		big = false,
		armoryHref = null,
		children
	}: {
		cfg: Config;
		character: { name: string; surname: string | null; class: string; spec: string | null; role: Role; race: string | null; level: number };
		big?: boolean;
		// Page du perso dans l'Armurerie de Blizzard (voir $lib/armory).
		armoryHref?: string | null;
		children?: Snippet;
	} = $props();
</script>

<div class="title" class:big>
	<ClassEmblem {cfg} classId={c.class} role={c.role} size={big ? 56 : 44} />
	<div class="id">
		<h2><span class="name class-ink" style:--c={classColor(cfg, c.class)}>{c.name}</span>{#if c.surname}{' '}<span class="surname">{c.surname}</span>{/if}<ArmoryLink href={armoryHref} name={c.name} /></h2>
		<span class="meta">St. {c.level}{#if c.race}{' '}{raceName(cfg, c.race)}{/if} {className(cfg, c.class)} · {specRole(cfg, c.class, c.spec, c.role)}</span>
	</div>
	{#if children}<div class="extra">{@render children()}</div>{/if}
</div>

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.875rem;
	}
	.id {
		display: grid;
		flex: 1;
		min-width: 12rem;
		line-height: 1.3;
	}
	h2 {
		margin: 0;
		font-family: var(--font-body);
		font-size: 1.0625rem;
		font-weight: 600;
		letter-spacing: 0;
	}
	.big h2 {
		font-family: var(--font-display);
		font-size: 1.5rem;
	}
	.surname {
		color: var(--muted);
		font-weight: 400;
		font-size: 0.875em;
	}
	.meta {
		color: var(--muted);
		font-size: 0.875rem;
	}
	.extra {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.375rem;
	}
</style>
