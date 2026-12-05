import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { audit } from './audit';
import { db, schema } from './db';
import { applyImport, planImport, readExport } from './game-import';
import { permissionFor, refreshMembership, type Permission } from './permissions';

// Synchronisation automatique : le programme InnkeeperSync, sur le PC du joueur, envoie le
// fichier de l'addon dès que le jeu l'écrit (déconnexion, /reload). Il s'identifie par une
// clé personnelle. Clé d'officier : tout l'export (registre de la guilde compris) ;
// clé de membre : seulement les persos de son propre compte.

const { syncTokens, users, characters } = schema;

export const MAX_TOKENS = 5;
export const MAX_SYNC_BYTES = 5 * 1024 * 1024;
// Deux envois rapprochés d'un même fichier modifié : le second attend.
const MIN_INTERVAL_MS = 10_000;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export class SyncError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

export function listSyncTokens(userId: string) {
	return db()
		.select({ id: syncTokens.id, label: syncTokens.label, hint: syncTokens.hint, lastUsedAt: syncTokens.lastUsedAt, createdAt: syncTokens.createdAt })
		.from(syncTokens)
		.where(eq(syncTokens.userId, userId))
		.orderBy(desc(syncTokens.createdAt), desc(syncTokens.id))
		.all();
}

/** Crée une clé ; elle n'est renvoyée qu'ici, en clair, pour être copiée dans le programme. */
export function createSyncToken(userId: string, label: string) {
	if (listSyncTokens(userId).length >= MAX_TOKENS) throw new SyncError(`Höchstens ${MAX_TOKENS} Schlüssel: Widerrufe die, die nicht mehr gebraucht werden.`, 400);
	const token = `iks_${randomBytes(24).toString('base64url')}`;
	db()
		.insert(syncTokens)
		.values({ userId, label: label.trim().slice(0, 40) || 'Mein PC', tokenHash: sha256(token), hint: token.slice(0, 8) })
		.run();
	return token;
}

export function revokeSyncToken(userId: string, id: number) {
	return db().delete(syncTokens).where(and(eq(syncTokens.id, id), eq(syncTokens.userId, userId))).run().changes > 0;
}

export interface SyncIdentity {
	tokenId: number;
	lastUsedAt: Date | null;
	lastFileHash: string | null;
	user: { id: string; displayName: string; avatar: string | null; permission: Permission };
}

const bearer = (header: string | null) => /^Bearer\s+(iks_[\w-]+)$/.exec(header ?? '')?.[1];

/** Clé lue dans l'en-tête `Authorization: Bearer …`, d'après les rôles Discord en cache. */
export function identify(header: string | null): SyncIdentity {
	const token = bearer(header);
	if (!token) throw new SyncError('Synchronisationsschlüssel fehlt.', 401);
	const row = db()
		.select({ t: syncTokens, u: users })
		.from(syncTokens)
		.innerJoin(users, eq(users.discordId, syncTokens.userId))
		.where(eq(syncTokens.tokenHash, sha256(token)))
		.get();
	if (!row) throw new SyncError('Unbekannter oder widerrufener Schlüssel: Erstelle einen neuen auf der Seite (Meine Charaktere → Synchronisierung).', 401);
	const permission = permissionFor(row.u);
	if (!permission) throw new SyncError('Dieses Konto hat keinen Zugriff mehr auf die Gildenseite.', 403);
	return {
		tokenId: row.t.id,
		lastUsedAt: row.t.lastUsedAt,
		lastFileHash: row.t.lastFileHash,
		user: { id: row.u.discordId, displayName: row.u.displayName, avatar: row.u.avatar, permission }
	};
}

/** Comme `identify`, après avoir relu les rôles du titulaire de la clé sur Discord (bot). */
export async function authenticate(header: string | null): Promise<SyncIdentity> {
	const token = bearer(header);
	const owner = token && db().select({ userId: syncTokens.userId }).from(syncTokens).where(eq(syncTokens.tokenHash, sha256(token))).get();
	if (owner) await refreshMembership(owner.userId);
	return identify(header);
}

export interface SyncResult {
	scope: 'guild' | 'own';
	unchanged: boolean;
	changed: number;
	synced: number;
}

/** Importe le fichier envoyé par le programme, selon les droits de la clé. */
export function syncExport(who: SyncIdentity, source: string, now = Date.now()): SyncResult {
	const scope = who.user.permission === 'officer' ? 'guild' : 'own';
	const fileHash = sha256(source);
	const touch = (values: Partial<typeof syncTokens.$inferInsert>) =>
		db().update(syncTokens).set(values).where(eq(syncTokens.id, who.tokenId)).run();

	// Même fichier que la dernière fois (le programme redémarre…) : rien à refaire.
	if (fileHash === who.lastFileHash) {
		touch({ lastUsedAt: new Date(now) });
		return { scope, unchanged: true, changed: 0, synced: 0 };
	}
	if (who.lastUsedAt && now - who.lastUsedAt.getTime() < MIN_INTERVAL_MS) throw new SyncError('Zu schnell hintereinander gesendet: Versuche es in ein paar Sekunden erneut.', 429);

	const result = importForUser(who.user, source, 'sync');
	touch({ lastUsedAt: new Date(now), lastFileHash: fileHash });
	return result;
}

/**
 * Wendet eine Datei InnkeeperSync.lua an, mit den Rechten des Spielers: Offiziere für die ganze
 * Gilde, Mitglieder nur für ihre eigenen Charaktere. Für das Programm (Schlüssel) und für das
 * Hochladen von Hand (Meine Charaktere → Synchronisierung).
 */
export function importForUser(user: { id: string; displayName: string; permission: Permission }, source: string, via: 'sync' | 'manual'): SyncResult {
	const scope = user.permission === 'officer' ? 'guild' : 'own';
	const plan = planImport(readExport(source));
	if (scope === 'own') {
		// Un membre ne met à jour que ses persos ; le registre ne sert pas de référence « vu en jeu ».
		const own = new Set(
			db()
				.select({ id: characters.id })
				.from(characters)
				.where(eq(characters.userId, user.id))
				.all()
				.map((c) => c.id)
		);
		plan.updates = plan.updates.filter((u) => own.has(u.characterId));
		plan.rosterSize = 0;
		plan.guildBank = null;
	}
	const changed = applyImport(plan, { by: user.displayName, via });

	if (changed) {
		const locals = { user, candidate: null, admin: null } as unknown as App.Locals;
		audit(locals, 'game.sync', { label: plan.guild ?? 'Spieldaten', url: scope === 'guild' ? '/admin/import' : '/persos' }, {
			persos: changed,
			portee: scope === 'guild' ? 'ganze Gilde' : 'eigene Charaktere',
			export: plan.exportedAt.toISOString()
		});
	}
	return { scope, unchanged: false, changed, synced: plan.updates.length };
}
