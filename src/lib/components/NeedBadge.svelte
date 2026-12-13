<script lang="ts">
	import { needFor, type Needs } from '$lib/recruitment-needs';
	import type { Role } from '$lib/roles';

	// Place de la spé d'un candidat dans les besoins actuels du recrutement.
	let { needs, classId, specId, role, prefix = '' }: { needs: Needs; classId: string; specId: string | null; role: Role | null; prefix?: string } = $props();
	const need = $derived(needFor(needs, classId, specId, role));
	const TEXT = { high: 'recherchée en priorité', open: 'ouverte', closed: 'fermée au recrutement' } as const;
	const CLASS = { high: 'main', open: 'plain', closed: 'warn' } as const;
</script>

<span class="badge {CLASS[need]}" title="D'après les besoins actuels (Admin → Guilde → Recrutement)">{prefix}Spé {TEXT[need]}</span>
