import { z } from 'zod';
import { slugify } from '$lib/slug';
import { getBattlenet, getGuildBank, setGuildBank } from './settings';

// Banque de guilde, relevée par l'addon InnkeeperSync quand un officier ouvre sa fenêtre en jeu.

const money = z.number().int().min(0).nullish().catch(null);

export const guildBankSchema = z.object({
	guild: z.string().max(60).nullish(),
	at: z.number().int().positive(),
	money,
	nextTabCost: money,
	tabs: z
		.array(
			z.object({
				name: z.string().max(60).nullish(),
				viewable: z.boolean(),
				items: z
					.array(
						z.object({
							id: z.number().int().positive(),
							name: z.string().max(120).nullish(),
							count: z.number().int().min(1),
							quality: z.number().int().min(0).max(10).nullish(),
							// Famille d'objet du jeu (Enum.ItemClass), indépendante de la langue.
							class: z.number().int().min(0).max(50).nullish()
						})
					)
					.max(200)
			})
		)
		.max(20)
});
export type GuildBankExport = z.output<typeof guildBankSchema>;

/**
 * Garde le relevé, sauf s'il vient d'une autre guilde (reroll d'un officier) ou s'il est plus ancien
 * que celui déjà connu. Renvoie vrai s'il a été retenu.
 */
export function saveGuildBank(bank: GuildBankExport, by: string | null, now = Date.now()) {
	const ours = getBattlenet().guildSlug;
	if (ours && bank.guild && slugify(bank.guild) !== ours) return false;
	// Une date dans le futur bloquerait tous les relevés suivants.
	const at = Math.min(bank.at, Math.floor(now / 1000));
	const previous = getGuildBank();
	if (previous && at <= previous.at) return false;
	setGuildBank({
		at,
		by,
		money: bank.money ?? null,
		nextTabCost: bank.nextTabCost ?? null,
		// Onglet que cet officier ne voit pas en jeu : on garde ce qu'on en savait.
		tabs: bank.tabs.map((t, i) => ({ name: t.name || `Onglet ${i + 1}`, items: t.viewable ? t.items : (previous?.tabs[i]?.items ?? []) }))
	});
	return true;
}
