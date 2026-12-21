import { sql } from 'drizzle-orm';
import { db, schema } from './db';

const { characters } = schema;

/** Dernière connexion en jeu de chaque joueur, tous persos confondus (Battle.net ou addon InnkeeperSync). */
export function lastInGameByUser(): Map<string, Date> {
	const rows = db()
		.select({ userId: characters.userId, at: sql<number | null>`max(${characters.lastOnlineAt})` })
		.from(characters)
		.groupBy(characters.userId)
		.all();
	return new Map(rows.flatMap((r) => (r.at ? [[r.userId, new Date(r.at * 1000)] as const] : [])));
}

/** Date d'arrivée retenue : arrivée enregistrée, sinon première connexion au site (approximative). */
export const arrivalOf = (u: { joinedAt: Date | null; createdAt: Date }) => u.joinedAt ?? u.createdAt;
