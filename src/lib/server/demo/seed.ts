import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db';
import type { KnownRecipes, ProfessionEntry } from '../db/schema';
import { createLocalAdmin } from '../local-admin';
import {
	guildSchema,
	recruitmentSchema,
	setAccess,
	setBattlenet,
	setCharter,
	setDemoMarker,
	setDiscord,
	setGameImport,
	setGameRoster, setGuildBank,
	setGuild,
	setRaidHelper,
	setRecruitment
} from '../settings';
import type { DemoEvent } from './mock';

// Guilde fictive du mode démo : « Les Gardiens de l'Aube », Alliance. Toutes les dates sont
// relatives au moment du remplissage, pour que les sorties restent à venir.

export const DEMO_GUILD_ID = '900000000000000001';
export const DEMO_CHANNELS = {
	official: { id: '900000000000000010', name: 'sorties-officielles' },
	members: { id: '900000000000000011', name: 'sorties-membres' },
	officers: { id: '900000000000000012', name: 'officiers' },
	welcome: { id: '900000000000000013', name: 'bienvenue' }
};
export const DEMO_ROLES = { officer: '700000000000000001', member: '700000000000000002', newcomer: '700000000000000003' };

const DAY = 86_400_000;
// Activité en jeu : la plupart jouent chaque semaine, quelques-uns décrochent (jours sans connexion ; null : inconnu).
const LAST_SEEN: Record<string, number | null> = { Eodric: 12, Dorna: 17, Fennick: 26, Quillon: null };
// Recrue arrivée il y a plus de 90 jours : à revoir dans Admin → Progression.
const JOINED: Record<string, number> = { Tamsin: 104 };
const QUESTIONS = [
	'Welche Erfahrung hast du mit World of Warcraft?',
	'Wann hast du Zeit zum Spielen?',
	'Was motiviert dich, der Gilde beizutreten?',
	'Wie hast du die Gilde gefunden?'
];

type Char = [name: string, surname: string, race: string, cls: string, spec: string, role: 'tank' | 'healer' | 'melee' | 'ranged', level: number, professions: [string, number][]];
const { officer: R_OFF, member: R_MEM, newcomer: R_NEW } = DEMO_ROLES;

// Recettes exportées par l'addon (identifiants de sorts du Classic), pour la page Artisans.
// Icônes de Wowhead (noms de fichiers, relevés le 10/11/2026) : la démo n'appelle jamais Wowhead.
// Affichées seulement si les bulles Wowhead sont activées dans Admin → Guilde.
const DEMO_ICONS: Record<number, string> = { 13378: 'spell_holy_greaterheal', 13380: 'inv_enchant_formulagood_01', 13419: 'inv_enchant_formulagood_01', 13421: 'spell_holy_greaterheal', 13464: 'inv_enchant_formulagood_01', 13485: 'spell_holy_greaterheal', 13501: 'spell_holy_greaterheal', 13503: 'spell_holy_greaterheal', 13522: 'inv_enchant_formulagood_01', 13536: 'inv_enchant_formulagood_01', 13538: 'spell_holy_greaterheal', 13607: 'spell_holy_greaterheal', 13612: 'inv_enchant_formulagood_01', 13617: 'inv_enchant_formulagood_01', 13620: 'inv_enchant_formulagood_01', 13622: 'spell_holy_greaterheal', 13626: 'spell_holy_greaterheal', 13628: 'inv_staff_10', 2149: 'inv_boots_04', 2329: 'inv_potion_56', 2387: 'inv_misc_cape_14', 2538: 'inv_misc_food_18', 2540: 'inv_misc_food_18', 2660: 'inv_stone_sharpeningstone_01', 2663: 'inv_bracer_03', 2881: 'inv_misc_leatherscrap_03', 2963: 'inv_fabric_linen_02', 3275: 'inv_misc_bandage_15', 3276: 'inv_misc_bandage_18', 3277: 'inv_misc_bandage_14', 7418: 'spell_holy_greaterheal', 7420: 'spell_holy_greaterheal', 7421: 'inv_staff_goldfeathered_01', 7426: 'spell_holy_greaterheal', 7428: 'spell_holy_greaterheal', 7443: 'inv_enchant_formulagood_01', 7454: 'spell_holy_greaterheal', 7457: 'spell_holy_greaterheal', 7745: 'spell_holy_greaterheal', 7748: 'spell_holy_greaterheal', 7766: 'inv_enchant_formulagood_01', 7771: 'inv_enchant_formulagood_01', 7776: 'inv_enchant_formulagood_01', 7779: 'spell_holy_greaterheal', 7782: 'inv_enchant_formulagood_01', 7786: 'inv_enchant_formulagood_01', 7788: 'spell_holy_greaterheal', 7793: 'inv_misc_note_01', 7934: 'inv_misc_slime_01', 8604: 'inv_egg_03' };
const R = (id: number, name: string, category?: string) => ({ id, name, ...(category && { category }), ...(DEMO_ICONS[id] && { icon: DEMO_ICONS[id] }) });
const DEMO_RECIPES: Record<string, KnownRecipes[]> = {
	Aldren: [{ profession: 'blacksmithing', skill: 182, recipes: [R(2660, 'Rauer Wetzstein'), R(2663, 'Kupferarmschienen')] }],
	Ysolde: [
		{
			profession: 'alchemy',
			skill: 168,
			recipes: [
				// Composants exportés par l'addon 1.4 ; la Fiole vide n'a pas de prix à l'HV de démo (estimation partielle).
				{ ...R(2330, 'Schwacher Heiltrank'), reagents: [{ id: 2447, name: 'Friedensblume', count: 1 }, { id: 765, name: 'Silberblatt', count: 1 }, { id: 3371, name: 'Leere Phiole', count: 1 }] },
				R(2329, 'Elixier der Löwenstärke'),
				R(17187, 'Transmutation: Arkanit'),
				R(17559, 'Transmutation: Luft zu Feuer')
			],
			// Abklingzeiten des Addons ab 1.5: Arkanit gerade transmutiert, Luft zu Feuer bereit.
			cooldowns: { at: Math.floor(Date.now() / 1000) - 3600, list: [{ id: 17187, readyAt: Math.floor(Date.now() / 1000) + 46 * 3600 }] }
		}
	],
	Lysandre: [
		{ profession: 'tailoring', skill: 170, recipes: [R(2963, 'Leinenstoffballen'), R(2387, 'Leinenumhang'), R(18560, 'Mondstoff')], cooldowns: { at: Math.floor(Date.now() / 1000) - 7200, list: [] } },
		// Liste longue : montre le cadre qui défile et le filtre.
		{
			profession: 'enchanting',
			skill: 158,
			recipes: [
			R(7418, 'Armschiene - Minderwertige Ausdauer'), R(7420, 'Brust - Minderwertige Ausdauer'), R(7421, 'Runenverzierte Kupferrute'), R(7426, 'Brust - Schwache Absorption'), R(7428, 'Armschiene - Schwache Abwehr'), R(7443, 'Brust - Schwache Intelligenz'), R(7454, 'Umhang - Schwacher Widerstand'), R(7457, 'Armschiene - Schwache Ausdauer'), R(7745, 'Zweihandwaffe - Schwacher Einschlag'), R(7748, 'Brust - Geringe Ausdauer'),
			R(7766, 'Armschiene - Schwache Willenskraft'), R(7771, 'Umhang - Schwacher Schutz'), R(7776, 'Brust - Geringe Intelligenz'), R(7779, 'Armschiene - Schwache Beweglichkeit'), R(7782, 'Armschiene - Schwache Stärke'), R(7786, 'Waffe - Schwacher Wildtiertöter'), R(7788, 'Waffe - Schwaches Schlagen'), R(7793, 'Zweihandwaffe - Geringe Intelligenz'), R(13378, 'Schild - Schwache Ausdauer'), R(13380, 'Zweihandwaffe - Geringe Willenskraft'),
			R(13419, 'Umhang - Schwache Beweglichkeit'), R(13421, 'Umhang - Geringer Schutz'), R(13464, 'Schild - Geringer Schutz'), R(13485, 'Schild - Geringe Willenskraft'), R(13501, 'Armschiene - Geringe Ausdauer'), R(13503, 'Waffe - Geringes Schlagen'), R(13522, 'Umhang - Geringer Schattenwiderstand'), R(13536, 'Armschiene - Geringe Stärke'), R(13538, 'Brust - Geringe Absorption'), R(13607, 'Brust - Intelligenz'),
			R(13612, 'Handschuhe - Bergbau'), R(13617, 'Handschuhe - Kräuterkunde'), R(13620, 'Handschuhe - Angeln'), R(13622, 'Armschiene - Geringe Intelligenz'), R(13626, 'Brust - Schwache Werte'), R(13628, 'Runenverzierte Goldrute')
			]
		}
	],
	Eodric: [{ profession: 'leatherworking', skill: 171, recipes: [R(2881, 'Leichtes Leder'), R(2149, 'Handgenähte Lederstiefel')] }],
	Brunhild: [
		// Exportées par l'addon 0.17 : rangées par sous-section, comme dans la fenêtre du métier.
		{ profession: 'first-aid', skill: 150, recipes: [{ ...R(3275, 'Leinenverband', 'Verbände'), reagents: [{ id: 2589, name: 'Leinenstoff', count: 1 }] }, { ...R(3276, 'Schwerer Leinenverband', 'Verbände'), reagents: [{ id: 2589, name: 'Leinenstoff', count: 2 }] }, { ...R(3277, 'Wollverband', 'Verbände'), reagents: [{ id: 2592, name: 'Wollstoff', count: 1 }] }, R(7934, 'Gegengift', 'Heilmittel')] },
		{ profession: 'cooking', skill: 120, recipes: [R(2538, 'Verkohltes Wolfsfleisch', 'Einfache Gerichte'), R(8604, 'Kräutergebackenes Ei', 'Ausdauersteigerndes Essen'), R(2540, 'Geröstetes Eberfleisch', 'Stärkesteigerndes Essen')] }
	]
};

// [pseudo, rôles Discord, persos (le premier est le main)]
const PLAYERS: [string, string[], Char[]][] = [
	['Aldren', [R_OFF, R_MEM], [['Aldren', 'Bouclier-d’Aube', 'human', 'paladin', 'protection', 'tank', 60, [['blacksmithing', 182], ['mining', 190]]], ['Mirabel', 'Bouclier-d’Aube', 'gnome', 'mage', 'frost', 'ranged', 17, [['tailoring', 95]]]]],
	['Ysolde', [R_OFF, R_MEM], [['Ysolde', 'Clairval', 'night-elf', 'priest', 'holy', 'healer', 60, [['herbalism', 175], ['alchemy', 168]]]]],
	['Thorgrim', [R_MEM], [['Thorgrim', 'Barbe-de-Fer', 'dwarf', 'warrior', 'fury', 'melee', 60, [['mining', 160], ['engineering', 152]]]]],
	['Lysandre', [R_MEM], [['Lysandre', 'Valombre', 'human', 'mage', 'frost', 'ranged', 60, [['tailoring', 170], ['enchanting', 158]]]]],
	['Pipwick', [R_MEM], [['Pipwick', 'Rouage', 'gnome', 'warlock', 'affliction', 'ranged', 60, [['tailoring', 140], ['enchanting', 131]]]]],
	['Veyra', [R_MEM], [['Veyra', 'Feuillelune', 'night-elf', 'druid', 'restoration', 'healer', 60, [['herbalism', 165], ['alchemy', 150]]]]],
	['Eodric', [R_MEM], [['Eodric', 'Mainfine', 'human', 'rogue', 'combat', 'melee', 60, [['leatherworking', 171], ['skinning', 180]]]]],
	['Dorna', [R_MEM], [['Dorna', 'Pierrefeu', 'dwarf', 'hunter', 'marksmanship', 'ranged', 60, [['skinning', 150], ['leatherworking', 138]]]]],
	['Halvard', [R_MEM], [['Halvard', 'Cendrelame', 'human', 'warrior', 'protection', 'tank', 60, [['blacksmithing', 145], ['mining', 155]]]]],
	['Brunhild', [R_MEM], [['Brunhild', 'Marteau-Clair', 'dwarf', 'priest', 'discipline', 'healer', 60, [['first-aid', 150], ['cooking', 120]]]]],
	['Fennick', [R_MEM], [['Fennick', 'Étincelle', 'gnome', 'mage', 'fire', 'ranged', 57, [['engineering', 130], ['mining', 140]]]]],
	['Kerrin', [R_MEM], [['Kerrin', 'Sentebois', 'night-elf', 'hunter', 'survival', 'ranged', 53, [['herbalism', 120]]]]],
	['Tamsin', [R_NEW], [['Tamsin', 'Noirsceau', 'human', 'warlock', 'demonology', 'ranged', 19, [['tailoring', 80]]]]],
	['Quillon', [R_NEW], [['Quillon', 'Furtif', 'gnome', 'rogue', 'subtlety', 'melee', 16, []]]],
	// Départs : Corwen a rejoint une autre guilde (Admin → Anciens membres), Maelis n'est plus dans le registre.
	['Corwen', [R_MEM], [['Corwen', 'Brisevent', 'human', 'hunter', 'beast-mastery', 'ranged', 30, [['skinning', 160], ['leatherworking', 150]]]]],
	['Maelis', [R_MEM], [['Maelis', 'Ombrelune', 'night-elf', 'rogue', 'assassination', 'melee', 24, [['herbalism', 110]]]]]
];

// Candidats (pas encore sur le serveur) : [pseudo, perso visé, réponses, avis des officiers]
const APPLICANTS: [string, Char, string[], [string, 1 | -1][]][] = [
	[
		'Aelith',
		['Aelith', 'Chantorée', 'night-elf', 'priest', 'holy', 'healer', 22, []],
		["Spiele seit Vanilla, habe bis Wrath im Raid geheilt.", 'Jeden Abend außer donnerstags, und sonntagnachmittags.', 'Eine entspannte Gilde, um Forever ohne Druck zu entdecken.', 'Über den deutschsprachigen Forever-Discord.'],
		[['Ysolde', 1], ['Aldren', 1]]
	],
	[
		'Gorvan',
		['Gorvan', 'Fendroc', 'dwarf', 'warrior', 'protection', 'tank', 18, []],
		['Ich fange nach mehreren Jahren wieder mit WoW an, vor allem als Tank.', 'Mittwoch- und Sonntagabend, manchmal unter der Woche.', "Ich mag die Atmosphäre organisierter Raids.", 'Ein Freund von Thorgrim.'],
		[['Aldren', 1]]
	]
];

// Comptes sans perso dans la guilde (archivage).
const EXTRA = ['Nyssa', 'Gaspard'];

/** Identifiant Discord fictif d'un joueur de la démo, d'après sa place dans la liste. */
export const demoUserId = (pseudo: string) => {
	const i = PLAYERS.findIndex(([p]) => p === pseudo);
	if (i >= 0) return String(800000000000000001n + BigInt(i));
	const j = APPLICANTS.findIndex(([p]) => p === pseudo);
	if (j >= 0) return String(800000000000000101n + BigInt(j));
	const k = EXTRA.indexOf(pseudo);
	if (k >= 0) return String(800000000000000201n + BigInt(k));
	throw new Error(`Unbekannter Demo-Spieler: ${pseudo}`);
};

const SPECS: Record<string, string> = {
	'paladin:protection': 'Protection1',
	'priest:holy': 'Holy',
	'warrior:fury': 'Fury',
	'mage:frost': 'Frost',
	'warlock:affliction': 'Gebrechen',
	'druid:restoration': 'Restoration',
	'rogue:combat': 'Kampf',
	'hunter:marksmanship': 'Marksmanship',
	'warrior:protection': 'Schutz',
	'priest:discipline': 'Disziplin',
	'mage:fire': 'Fire',
	'hunter:survival': 'Survival',
	'warlock:demonology': 'Demonology',
	'rogue:subtlety': 'Subtlety',
	'hunter:beast-mastery': 'Beastmastery',
	'rogue:assassination': 'Assassination'
};
const RH_ROLE = { tank: 'Tank', melee: 'Melee', ranged: 'Ranged', healer: 'Healer' };

/** Remplit une base vide avec la guilde fictive ; renvoie les sorties simulées de Raid-Helper. */
export function seedDemo(now = Date.now()): DemoEvent[] {
	setGuild(
		guildSchema.parse({
			name: 'Die Hüter der Morgenröte',
			faction: 'alliance',
			serverType: 'pve',
			tagline: 'Entspannte PvE-Gilde, Raids mittwochs und sonntags',
			description:
				"Wir sind eine deutschsprachige Gilde von Erwachsenen, die aus Spaß am gemeinsamen Spielen zocken: Dungeons am Abend, Gruppenquests und ein Raid-Roster, das sich auf die Eröffnung von Tiefengrabhügel vorbereitet.\n\nGute Laune und Pünktlichkeit sind uns wichtiger als Leistung.",
			ambitions: ['pve', 'casual'],
			schedule: 'Raids: mittwochs und sonntags, 21:00 – 23:30 Uhr\nDungeons und Quests: jeden Abend, nach Bedarf',
			recruitment: {
				open: true,
				needs: {
					'priest.holy.healer': 'high',
					'priest.discipline.healer': 'high',
					'shaman.restoration.healer': 'high',
					'druid.restoration.healer': 'high',
					'warrior.protection.tank': 'open',
					'mage.frost.ranged': 'open',
					'mage.fire.ranged': 'open',
					'mage.arcane.ranged': 'open',
					'rogue.combat.melee': 'open'
				},
				classes: [],
				roles: [],
				text: 'Wir suchen vor allem Heiler, um das Raid-Roster zu vervollständigen.'
			},
			accentColor: '#4f8fd6',
			timezone: 'Europe/Berlin',
			publicStats: true
		})
	);
	// Valeurs fictives : la simulation répond à la place de Discord et de Raid-Helper.
	setDiscord({ clientId: '900000000000000100', clientSecret: 'demo-client-secret', guildId: DEMO_GUILD_ID, botToken: 'demo-bot-token' });
	setAccess({ mode: 'mapped-roles' });
	setRaidHelper({ apiKey: 'demo-raidhelper-key', defaultChannelId: DEMO_CHANNELS.official.id, memberChannelId: DEMO_CHANNELS.members.id, discordEvents: true });
	setRecruitment(
		recruitmentSchema.parse({
			arrivalRoleId: R_NEW,
			notifyChannelId: DEMO_CHANNELS.officers.id,
			mentionRoleId: R_OFF,
			inviteChannelId: DEMO_CHANNELS.welcome.id,
			reapplyDays: 30,
			reviewDays: 90,
			questions: QUESTIONS
		})
	);
	// Registre du dernier envoi d'InnkeeperSync : tous les persos sauf Quillon (pas encore dans la
	// guilde en jeu), plus deux membres sans fiche sur le site.
	const gameRoster = [
		...PLAYERS.flatMap(([, roles, chars]) =>
			chars
				.filter(([name]) => name !== 'Quillon')
				.map(([name, surname, , cls, , , level]) => ({ name: `${name} ${surname}`, level, class: cls.toUpperCase(), rank: roles.includes(R_OFF) ? 'Offizier' : roles.includes(R_NEW) ? 'Neuling' : 'Mitglied' }))
		),
		{ name: 'Rowena Brisevent', level: 22, class: 'MAGE', rank: 'Neuling' },
		{ name: 'Garrick Tonnelier', level: 18, class: 'WARRIOR', rank: 'Neuling' }
	];
	const synced = { appliedAt: Math.floor((now - 2 * 3_600_000) / 1000), exportedAt: Math.floor((now - 3 * 3_600_000) / 1000) };
	setGameImport({ ...synced, rosterSize: gameRoster.length });
	setGameRoster({ ...synced, by: 'Aldren', via: 'sync', roster: gameRoster });
	setGuildBank({
		at: synced.exportedAt,
		by: 'Aldren',
		money: 1_843_250,
		nextTabCost: 2_500_000,
		tabs: [
			{
				name: 'Selbstbedienung',
				items: [
					{ id: 858, name: 'Geringer Heiltrank', count: 27, quality: 1, class: 0 },
					{ id: 2592, name: 'Wollstoff', count: 46, quality: 1, class: 7 },
					{ id: 4306, name: 'Seidenstoff', count: 140, quality: 1, class: 7 },
					{ id: 2835, name: 'Grober Stein', count: 45, quality: 1, class: 7 },
					{ id: 5966, name: 'Handschuhe des Wächters', count: 3, quality: 2, class: 4 }
				]
			},
			{
				name: 'Vorrat',
				items: [
					{ id: 5775, name: 'Muster: Schwarzer Seidenbeutel', count: 1, quality: 2, class: 9 },
					{ id: 6661, name: 'Rezept: Pikante Deviatwonne', count: 1, quality: 2, class: 9 },
					{ id: 11288, name: 'Großer Zauberstab', count: 2, quality: 2, class: 2 }
				]
			}
		]
	});
	// Battle.net simulé (voir mock.ts) : la vérification des persos dans l'Armurerie marche en démo.
	setBattlenet({ clientId: 'demo'.repeat(8), clientSecret: 'demo'.repeat(8), region: 'eu', guildSlug: 'les-gardiens-de-laube' });
	setCharter({ text: CHARTER, updatedAt: now, updatedBy: 'Aldren' });

	for (const [id, name, permission, position] of [
		[R_OFF, 'Offizier', 'officer', 3],
		[R_MEM, 'Mitglied', 'member', 2],
		[R_NEW, 'Neuer Bewerber', 'member', 1]
	] as const)
		db().insert(schema.discordRoles).values({ id, name, permission, position }).onConflictDoNothing().run();

	// Admin local : on y entre par le choix de profil, son mot de passe ne sert jamais.
	createLocalAdmin('admin-demo', randomBytes(24).toString('base64url'));

	const professions = (list: [string, number][]): ProfessionEntry[] => list.map(([id, level]) => ({ id, level }));
	PLAYERS.forEach(([pseudo, roles, chars], i) => {
		const userId = demoUserId(pseudo);
		db()
			.insert(schema.users)
			.values({
				discordId: userId,
				discordUsername: pseudo.toLowerCase(),
				displayName: pseudo,
				roles,
				inGuild: true,
				rolesCheckedAt: new Date(now),
				createdAt: new Date(now - (JOINED[pseudo] ?? 40 - i) * DAY),
				lastLogin: new Date(now - (i % 5) * DAY),
				joinedAt: new Date(now - (JOINED[pseudo] ?? 40 - i) * DAY)
			})
			.run();
		chars.forEach(([name, surname, race, cls, spec, role, level, profs], k) => {
			db()
				.insert(schema.characters)
				.values({
					userId,
					name,
					surname,
					race,
					class: cls,
					spec,
					role,
					isMain: k === 0,
					level,
					professions: professions(profs),
					pve: role === 'healer' || role === 'tank' ? 'competitive' : 'casual',
					pvp: i % 3 === 0 ? 'casual' : null,
					knownRecipes: DEMO_RECIPES[name] ?? null,
					lastOnlineAt: LAST_SEEN[pseudo] === null ? null : new Date(now - (LAST_SEEN[pseudo] ?? i % 4) * DAY - 3_600_000),
					gameSyncedAt: new Date(now - 2 * 3_600_000)
				})
				.run();
		});
	});

	db()
		.update(schema.users)
		.set({
			roles: [],
			leftAt: new Date(now - 2 * DAY),
			leftBy: 'Battle.net',
			leftForGuild: 'Die Klingen des Nordens',
			leftDiscord: 'Vom Bot entfernte Rollen: Mitglied.'
		})
		.where(eq(schema.users.discordId, demoUserId('Corwen')))
		.run();
	// Comptes jamais vus dans la guilde : Nyssa, à archiver depuis Joueurs ; Gaspard, déjà archivé.
	for (const [pseudo, archived] of [['Nyssa', false], ['Gaspard', true]] as const)
		db()
			.insert(schema.users)
			.values({
				discordId: demoUserId(pseudo),
				discordUsername: pseudo.toLowerCase(),
				displayName: pseudo,
				roles: archived ? [] : [R_NEW],
				inGuild: true,
				createdAt: new Date(now - 30 * DAY),
				lastLogin: new Date(now - 30 * DAY),
				...(archived ? { archived, leftAt: new Date(now - 6 * DAY), leftBy: 'Aldren', leftSeenAt: new Date(now - 6 * DAY), leftComment: 'Kennt niemand', leftDiscord: 'Vom Bot entfernte Rollen: Neuling.' } : {})
			})
			.run();
	// Dorna a annoncé son absence.
	db().update(schema.users).set({ pausedAt: new Date(now - 16 * DAY), pausedUntil: new Date(now + 12 * DAY), pauseNote: 'Auf Reisen, zurück im Januar' }).where(eq(schema.users.discordId, demoUserId('Dorna'))).run();
	db().update(schema.users).set({ absentSince: new Date(now - 3 * 3_600_000) }).where(eq(schema.users.discordId, demoUserId('Maelis'))).run();

	// Prix de l'hôtel des ventes de démo (pc), comme lus sur Battle.net.
	for (const [itemId, unitPrice] of [[2589, 25], [2592, 110], [2447, 30], [765, 15]])
		db().insert(schema.auctionPrices).values({ itemId, unitPrice, minPrice: unitPrice - 5, quantity: 500, updatedAt: new Date(now) }).run();

	// Commandes de craft : une ouverte avec commission, un prix proposé à Aldren, une prise, une livrée.
	const order = (requester: string, recipeId: number, recipeName: string, profession: string, extra: Partial<typeof schema.craftOrders.$inferInsert>) =>
		db()
			.insert(schema.craftOrders)
			.values({ requesterId: demoUserId(requester), recipeId, recipeName, profession, ...extra })
			.run();
	order('Thorgrim', 3277, 'Wollverband', 'first-aid', { quantity: 20, materials: true, commission: 2000, comment: 'Für den Raid am Donnerstag schicke ich dir den Stoff.', createdAt: new Date(now - 5 * 3_600_000) });
	order('Aldren', 8604, 'Kräutergebackenes Ei', 'cooking', { quantity: 10, materials: false, budget: 5000, status: 'quoted', quotedBy: demoUserId('Brunhild'), price: 8000, createdAt: new Date(now - 8 * 3_600_000) });
	order('Pipwick', 2330, 'Schwacher Heiltrank', 'alchemy', { quantity: 10, materials: false, price: 12_000, status: 'taken', takenBy: demoUserId('Ysolde'), createdAt: new Date(now - DAY) });
	order('Lysandre', 2663, 'Kupferarmschienen', 'blacksmithing', { quantity: 1, materials: true, status: 'delivered', takenBy: demoUserId('Aldren'), createdAt: new Date(now - 3 * DAY), closedAt: new Date(now - 2 * DAY), rating: 'up', ratedAt: new Date(now - 2 * DAY) });
	// Livrées : une notée 👍 plus tôt, une à noter par Aldren (profil d'officier de la démo).
	order('Pipwick', 3275, 'Leinenverband', 'first-aid', { quantity: 20, materials: true, status: 'delivered', takenBy: demoUserId('Ysolde'), createdAt: new Date(now - 20 * DAY), closedAt: new Date(now - 18 * DAY), rating: 'up', ratedAt: new Date(now - 18 * DAY) });
	order('Aldren', 2329, 'Elixier der schwachen Stärke', 'alchemy', { quantity: 5, materials: true, commission: 2000, status: 'delivered', takenBy: demoUserId('Ysolde'), createdAt: new Date(now - 2 * DAY), closedAt: new Date(now - DAY) });

	// Sondage sur l'organisation des raids : la plupart ont répondu, pas Pipwick (profil membre de la démo).
	const poll = db()
		.insert(schema.polls)
		.values({
			title: 'Raid-Planung 2027',
			description: 'Wir legen den Raid-Rhythmus für den Start im Januar fest. Bis zum Ende kannst du deine Antwort noch ändern.',
			questions: [
				{ id: 'q1', text: 'Wie viele Raids pro Woche?', multiple: false, options: [{ id: 'q1o1', label: '2 Abende' }, { id: 'q1o2', label: '2 Abende + 1 optional' }, { id: 'q1o3', label: '3 Abende' }] },
				{ id: 'q2', text: 'Welche Abende passen dir?', multiple: true, options: [{ id: 'q2o1', label: 'Dienstag' }, { id: 'q2o2', label: 'Mittwoch' }, { id: 'q2o3', label: 'Donnerstag' }, { id: 'q2o4', label: 'Sonntag' }] },
				{ id: 'q3', text: 'Welche Uhrzeiten?', multiple: false, options: [{ id: 'q3o1', label: '20:30 – 23:30 Uhr' }, { id: 'q3o2', label: '21:00 – 24:00 Uhr' }] }
			],
			closesAt: new Date(now + 6 * DAY),
			createdBy: demoUserId('Aldren'),
			createdByName: 'Aldren',
			createdAt: new Date(now - 2 * DAY),
			publishedAt: new Date(now - 2 * DAY)
		})
		.returning()
		.get();
	const answers: [string, string, string[], string, string | null][] = [
		['Thorgrim', 'q1o2', ['q2o1', 'q2o3'], 'q3o2', null],
		['Lysandre', 'q1o1', ['q2o3', 'q2o4'], 'q3o1', 'Sonntags fange ich lieber früher an.'],
		['Brunhild', 'q1o2', ['q2o1', 'q2o3', 'q2o4'], 'q3o2', null],
		['Ysolde', 'q1o3', ['q2o1', 'q2o2', 'q2o3'], 'q3o2', null],
		['Veyra', 'q1o2', ['q2o3', 'q2o4'], 'q3o1', 'In der ersten Januarwoche bin ich nicht da.']
	];
	answers.forEach(([pseudo, q1, q2, q3, comment], i) =>
		db()
			.insert(schema.pollResponses)
			.values({ pollId: poll.id, userId: demoUserId(pseudo), answers: { q1: [q1], q2, q3: [q3] }, comment, updatedAt: new Date(now - (i + 1) * 3_600_000) })
			.run()
	);

	APPLICANTS.forEach(([pseudo, [name, surname, race, cls, spec, role, level], answers, votes], i) => {
		const userId = demoUserId(pseudo);
		db().insert(schema.users).values({ discordId: userId, discordUsername: pseudo.toLowerCase(), displayName: pseudo, roles: [], inGuild: false }).run();
		const app = db()
			.insert(schema.applications)
			.values({
				userId,
				character: { name, surname, race, class: cls, spec, role, level, professions: [], pve: 'competitive', pvp: null },
				answers: QUESTIONS.map((question, k) => ({ question, answer: answers[k] })),
				charterAcceptedAt: new Date(now - (i + 1) * DAY),
				createdAt: new Date(now - (i + 1) * DAY)
			})
			.returning()
			.get();
		for (const [voter, value] of votes) db().insert(schema.applicationVotes).values({ applicationId: app.id, voterId: demoUserId(voter), voterName: voter, value }).run();
	});

	const roster = db().insert(schema.rosters).values({ name: 'Roster Tiefengrabhügel', description: '10er-Gruppe für die Raid-Eröffnung', visibility: 'members' }).returning().get();
	const mains = db().select().from(schema.characters).all().filter((c) => c.isMain);
	for (const c of [...mains].sort((a, b) => b.level - a.level).slice(0, 10)) db().insert(schema.rosterMembers).values({ rosterId: roster.id, characterId: c.id }).run();

	for (const [name, importance, usage, description, curseforgeUrl, otherUrl, roles] of ADDONS)
		db().insert(schema.addons).values({ name, importance, usage, description, curseforgeUrl, otherUrl, roles }).run();

	const events = demoEvents(now, mains);
	for (const e of events)
		db()
			.insert(schema.outings)
			.values({ eventId: e.id, kind: e.channelId === DEMO_CHANNELS.official.id ? 'official' : 'member', createdBy: e.leaderId, title: e.title, activity: e.activity, instanceId: e.instance, startTime: new Date(e.startTime * 1000) })
			.run();

	setDemoMarker();
	return events;
}

// Sorties Raid-Helper simulées : dans 1, 2, 3 et 41 jours, à heure fixe.
function demoEvents(now: number, mains: { userId: string; name: string; class: string; spec: string | null; role: keyof typeof RH_ROLE }[]): DemoEvent[] {
	const at = (days: number, hour: number) => {
		const d = new Date(now + days * DAY);
		d.setUTCHours(hour - 1, 0, 0, 0);
		return Math.floor(d.getTime() / 1000);
	};
	const signUps = (list: [string, string?][]) =>
		list.map(([pseudo, status], k) => {
			const c = mains.find((m) => m.userId === demoUserId(pseudo))!;
			return {
				id: k + 1,
				userId: c.userId,
				name: c.name,
				className: status ?? RH_ROLE[c.role],
				specName: status && status !== 'Bench' ? undefined : SPECS[`${c.class}:${c.spec}`],
				status: 'primary',
				position: k + 1,
				entryTime: Math.floor(now / 1000) - (20 - k) * 3600
			};
		});
	const event = (id: string, title: string, official: boolean, leader: string, startTime: number, description: string, activity: string, instance: string | null, limit: number, list: [string, string?][]): DemoEvent => {
		const channel = official ? DEMO_CHANNELS.official : DEMO_CHANNELS.members;
		return {
			id,
			serverId: DEMO_GUILD_ID,
			title,
			description,
			leaderName: leader,
			leaderId: demoUserId(leader),
			channelId: channel.id,
			channelName: channel.name,
			startTime,
			endTime: startTime + 9000,
			advancedSettings: { limit, duration: 150 },
			signUps: signUps(list),
			activity,
			instance
		};
	};
	return [
		event('910000000000000001', 'Dungeonabend: Die Schwarzschlundfeste', true, 'Aldren', at(1, 21), 'Kompletter Run zur Vorbereitung auf den Raid. Bringt Tränke und Essen mit.', 'dungeon', 'blackmaw-hold', 5, [
			['Aldren'],
			['Ysolde'],
			['Thorgrim'],
			['Lysandre'],
			['Eodric'],
			['Dorna', 'Bench'],
			['Pipwick', 'Tentative']
		]),
		event('910000000000000002', 'Raid: Tiefengrabhügel (Eröffnung)', true, 'Ysolde', at(41, 21), 'Erster Abend im neuen Raid. Aufstellung vorläufig, wir passen sie an die Anwesenden an.', 'raid', 'barrow-deeps', 10, [
			['Aldren'],
			['Halvard'],
			['Ysolde'],
			['Veyra'],
			['Brunhild'],
			['Thorgrim'],
			['Eodric'],
			['Lysandre'],
			['Pipwick'],
			['Dorna'],
			['Fennick', 'Bench'],
			['Kerrin', 'Late'],
			['Tamsin', 'Absence']
		]),
		event('910000000000000003', 'Gruppenquests im Rotkammgebirge', false, 'Pipwick', at(2, 20), 'Die Elitequests der Region, ganz entspannt.', 'quests', null, 5, [['Pipwick'], ['Fennick'], ['Tamsin'], ['Quillon']]),
		event('910000000000000004', 'Leder und Kräuter farmen', false, 'Veyra', at(3, 18), 'Eine Stunde Sammeln zu zweit oder zu dritt.', 'farm', null, 0, [['Veyra'], ['Kerrin']])
	];
}

const ADDONS: [string, 'essential' | 'raid' | 'recommended' | 'useful', 'guild' | 'dungeons' | 'quests' | 'professions' | 'pvp' | 'interface', string, string | null, string | null, ('tank' | 'healer')[]][] = [
	['Innkeeper Sync', 'essential', 'guild', 'Exportiert dein Gildenverzeichnis, deine Berufe und Rezepte für die Gildenseite.', 'https://www.curseforge.com/projects/1777916', '/addon/InnkeeperSync.zip', []],
	['Deadly Boss Mods', 'raid', 'dungeons', 'Boss-Warnungen: Die ganze Gilde nutzt dasselbe, damit alle die gleichen Ansagen hören.', 'https://www.curseforge.com/wow/addons/deadly-boss-mods', null, []],
	['Questie', 'recommended', 'quests', 'Alle verfügbaren Quests auf der Karte, mit Berufslehrern und Briefkästen.', 'https://www.curseforge.com/wow/addons/questie', null, []],
	['Auctionator', 'recommended', 'professions', 'Einfacheres Auktionshaus: Preise in den Tooltips, Einstellen mit einem Klick.', 'https://www.curseforge.com/wow/addons/auctionator', null, []],
	['EasyMarks', 'recommended', 'dungeons', 'Ziele mit einem Klick markieren.', null, null, ['tank']],
	['Details!', 'useful', 'interface', 'Der Schadensmesser ist ins Spiel integriert; Details! gibt ihm ein anderes Aussehen.', 'https://www.curseforge.com/wow/addons/details', null, []]
];

const CHARTER = `Willkommen bei den Hütern der Morgenröte! Ein paar einfache Regeln, damit sich alle wohlfühlen, im Spiel wie auf Discord.

# Unsere Werte

## Respekt
Gegenüber allen, im Spiel wie auf Discord. Keine Beleidigungen, kein Spott über Stufe oder Ausrüstung.

## Keine Verpflichtung
Jeder spielt in seinem Tempo, je nach Zeit. Das echte Leben geht vor.

## Zusammenhalt
Wir unterstützen uns, teilen und lernen gemeinsam.

# Die Discord-Kanäle

- **#ankündigungen**: nur lesen.
- **#offizielle-termine**: Raids und Events, organisiert von den Offizieren.
- **#mitglieder-termine**: Dungeons, Quests und Farmen, vorgeschlagen von Mitgliedern.

**Möge das Licht unsere Schritte leiten!**`;
