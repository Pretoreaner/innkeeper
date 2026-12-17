<script lang="ts">
	import { needFor, type Needs } from '$lib/recruitment-needs';
	import type { Role } from '$lib/roles';

	// Place de la spé d'un candidat dans les besoins actuels du recrutement.
	let { needs, classId, specId, role, prefix = '' }: { needs: Needs; classId: string; specId: string | null; role: Role | null; prefix?: string } = $props();
	const need = $derived(needFor(needs, classId, specId, role));
	const TEXT = { high: 'bevorzugt gesucht', open: 'offen', closed: 'für Rekrutierung geschlossen' } as const;
	const CLASS = { high: 'main', open: 'plain', closed: 'warn' } as const;
</script>

<span class="badge {CLASS[need]}" title="Nach dem aktuellen Bedarf (Admin → Gilde → Rekrutierung)">{prefix}Spezialisierung {TEXT[need]}</span>
