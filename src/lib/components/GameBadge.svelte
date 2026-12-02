<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { gameStatus } from '$lib/game-status';

	// Présence en jeu d'un perso : registre de la guilde (addon ou Battle.net) et Armurerie de Blizzard.
	// L'infobulle explique le badge au survol, au clavier et au toucher (le `title` du navigateur
	// ne s'affiche pas sur téléphone).
	let {
		character,
		importAt,
		showPending = false,
		armoryOnly = false
	}: {
		character: { gameSyncedAt: Date | null; createdAt: Date; armoryStatus?: 'found' | 'mismatch' | 'missing' | null; declaredNew?: boolean };
		importAt: Date | null;
		showPending?: boolean;
		/** Mitglied der Gilde im Spiel ohne Eintrag auf der Seite: nur Angaben aus dem Arsenal. */
		armoryOnly?: boolean;
	} = $props();

	const status = $derived(gameStatus(character, importAt));
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });

	type Badge = { kind: 'seen' | 'exists' | 'missing' | 'pending' | 'armory'; icon: string; label: string; tip: string };
	const badge = $derived.by((): Badge | null => {
		const sync = importAt ? ` (Synchronisierung vom ${day.format(importAt)})` : '';
		if (armoryOnly)
			return {
				kind: 'armory',
				icon: '✖',
				label: 'im Arsenal',
				tip: 'In der Gilde im Spiel, aber noch ohne Eintrag auf der Seite (nicht registriert oder noch nicht mit InnkeeperSync synchronisiert). Angaben aus dem Blizzard-Arsenal, alle 3 Stunden aktualisiert.'
			};
		if (character.armoryStatus === 'mismatch')
			return {
				kind: 'missing',
				icon: '⚠',
				label: 'andere Klasse im Spiel',
				tip: "Ein Charakter mit diesem Namen existiert im Spiel, aber mit einer anderen Klasse als im Eintrag. Prüfe die Klasse oder den Namen, falls es ein anderer Charakter ist."
			};
		if (status === 'seen')
			return { kind: 'seen', icon: '✔', label: 'im Spiel', tip: `In der Gilde im Spiel: Dieser Charakter steht im Gildenverzeichnis${sync}.` };
		if (character.armoryStatus === 'found')
			return {
				kind: 'exists',
				icon: '✔',
				label: 'existiert im Spiel',
				tip: "Dieser Charakter existiert im Spiel (Blizzard-Arsenal), ist aber nicht in der Gilde: noch nicht eingeladen oder ausgetreten. Er wechselt zu „im Spiel“, sobald er in der Gilde ist."
			};
		if (character.declaredNew)
			return { kind: 'pending', icon: '', label: 'neuer Charakter, noch nicht erstellt', tip: "Der Spieler gibt an, dass dieser Charakter im Spiel noch nicht existiert. Er wird automatisch geprüft, sobald er erstellt ist." };
		if (status === 'missing' || character.armoryStatus === 'missing')
			return {
				kind: 'missing',
				icon: '⚠',
				label: 'nicht im Spiel gefunden',
				tip:
					status === 'missing'
						? `Kein Charakter mit diesem Namen in der Gilde im Spiel${sync}. Vor- oder Nachname im Eintrag weichen vielleicht vom Spiel ab, oder der Charakter ist noch nicht in der Gilde.`
						: "Im Spiel nicht gefunden (Blizzard-Arsenal): Name falsch geschrieben, oder der Charakter war lange nicht mehr eingeloggt."
			};
		if (status === 'pending' && showPending)
			return { kind: 'pending', icon: '', label: 'noch nicht im Spiel geprüft', tip: 'Eintrag nach der letzten Synchronisierung erstellt: Er wird bei der nächsten geprüft.' };
		return null;
	});

	// Infobulle en position fixe : jamais coupée par un tableau qui défile. Souris : au survol ;
	// toucher : un appui l'ouvre, un autre la ferme ; clavier : au focus.
	let anchor = $state<HTMLElement>();
	let tip = $state<{ left: number; top: number; above: boolean } | null>(null);
	const id = `game-tip-${Math.random().toString(36).slice(2, 9)}`;

	function show() {
		if (!anchor) return;
		const r = anchor.getBoundingClientRect();
		const width = Math.min(288, window.innerWidth - 24);
		const left = Math.min(Math.max(12, r.left + r.width / 2 - width / 2), window.innerWidth - width - 12);
		const above = r.bottom + 120 > window.innerHeight;
		tip = { left, top: above ? r.top - 8 : r.bottom + 8, above };
	}
	const hide = () => (tip = null);
</script>

<svelte:window onscroll={hide} onresize={hide} />

{#if badge}
	<button
		type="button"
		class="game {badge.kind}"
		bind:this={anchor}
		aria-describedby={tip ? id : undefined}
		onpointerenter={(e) => e.pointerType === 'mouse' && show()}
		onpointerleave={(e) => e.pointerType === 'mouse' && hide()}
		onfocus={() => anchor?.matches(':focus-visible') && show()}
		onblur={hide}
		onclick={(e) => ('pointerType' in e && e.pointerType === 'mouse') || (tip ? hide() : show())}
	>
		{#if badge.icon}{badge.icon}{/if}<span class="label">{badge.icon ? ' ' : ''}{badge.label}</span>
	</button>
	{#if tip}
		<span {id} role="tooltip" class="tip" class:above={tip.above} style:left="{tip.left}px" style:top="{tip.top}px">{badge.tip}</span>
	{/if}
{/if}

<style>
	.game {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		min-height: 0;
		padding: 0.0625rem 0.5rem;
		border: 0;
		border-radius: 999px;
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
		vertical-align: middle;
		cursor: help;
	}
	.game:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
	}
	.seen {
		background: color-mix(in oklab, var(--good) 11%, var(--bg));
		color: var(--good);
	}
	.exists {
		background: color-mix(in oklab, var(--good) 7%, var(--bg));
		color: var(--good);
		font-weight: 500;
	}
	.missing {
		background: color-mix(in oklab, var(--warn) 11%, var(--bg));
		color: var(--warn);
	}
	.armory {
		background: color-mix(in oklab, var(--danger) 12%, var(--bg));
		color: var(--danger);
	}
	.pending {
		background: transparent;
		color: var(--muted);
		font-weight: 400;
	}
	.tip {
		position: fixed;
		z-index: 50;
		width: min(18rem, calc(100vw - 24px));
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		background: var(--surface);
		box-shadow: var(--shadow);
		color: var(--text);
		font-size: 0.8125rem;
		font-weight: 400;
		line-height: 1.45;
		white-space: normal;
		pointer-events: none;
	}
	.tip.above {
		transform: translateY(-100%);
	}
</style>
