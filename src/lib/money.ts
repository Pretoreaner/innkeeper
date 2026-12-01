// WoW-Münzen: 1 Gold = 100 Silber = 10 000 Kupfer. Beträge werden in Kupfer gespeichert.

export const COPPER_PER_SILVER = 100;
export const COPPER_PER_GOLD = 10_000;
/** Plafond d'un montant saisi (100 000 Gold), pour écarter les fautes de frappe. */
export const MAX_MONEY = 100_000 * COPPER_PER_GOLD;

/** „1 Gold 50 Silber“, „35 Kupfer“; null oder 0: leerer Text. */
export function formatMoney(copper: number | null | undefined) {
	if (!copper) return '';
	const gold = Math.floor(copper / COPPER_PER_GOLD);
	const silver = Math.floor((copper % COPPER_PER_GOLD) / COPPER_PER_SILVER);
	const rest = copper % COPPER_PER_SILVER;
	return [gold && `${gold} Gold`, silver && `${silver} Silber`, rest && `${rest} Kupfer`].filter(Boolean).join(' ');
}

/**
 * Lit les trois cases Gold / Silber / Kupfer d'un formulaire (`<nom>Gold`, `<nom>Silver`, `<nom>Copper`).
 * Cases vides : null. Renvoie une erreur si une case n'est pas un entier positif.
 */
export function readMoney(form: FormData, name: string): { value: number | null } | { error: string } {
	const parts = (['Gold', 'Silver', 'Copper'] as const).map((unit) => String(form.get(`${name}${unit}`) ?? '').trim());
	if (parts.every((p) => p === '')) return { value: null };
	const [gold, silver, copper] = parts.map((p) => (p === '' ? 0 : Number(p)));
	if (![gold, silver, copper].every((n) => Number.isInteger(n) && n >= 0)) return { error: 'Ungültiger Betrag: ganze Zahlen in G, S und K.' };
	const value = gold * COPPER_PER_GOLD + silver * COPPER_PER_SILVER + copper;
	if (value > MAX_MONEY) return { error: 'Betrag zu hoch.' };
	return { value: value || null };
}
