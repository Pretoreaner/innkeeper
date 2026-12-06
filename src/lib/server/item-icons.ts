import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { getDynamic } from './battlenet';
import { imageExtension, uploadsDir } from './guild-form';
import { getGuildBank } from './settings';

// Icônes des objets de la banque : demandées à l'API Battle.net à la première visite, puis gardées
// à côté de la base. Le navigateur des membres ne contacte que le site.

const HOST = 'render.worldofwarcraft.com';
const MAX_BYTES = 100 * 1024;
const PARALLEL = 4;
// Objet sans icône ou Battle.net en panne : pas de nouvel essai à chaque affichage de la page.
const RETRY_MS = 3_600_000;

const mediaSchema = z.object({ assets: z.array(z.object({ key: z.string(), value: z.url() })) });

const failed = new Map<number, number>();
const pending = new Map<number, Promise<string | null>>();

// La page demande toutes les icônes d'un coup : quelques téléchargements à la fois.
let active = 0;
const queue: (() => void)[] = [];
async function slot<T>(work: () => Promise<T>) {
	if (active >= PARALLEL) await new Promise<void>((resume) => queue.push(resume));
	else active++;
	try {
		return await work();
	} finally {
		// La place passe directement au suivant, sinon elle se libère.
		const next = queue.shift();
		if (next) next();
		else active--;
	}
}

async function download(id: number, file: string, fetchFn: typeof fetch) {
	const media = mediaSchema.safeParse(await getDynamic(`/data/wow/media/item/${id}`, fetchFn, 'static'));
	const url = media.data?.assets.find((a) => a.key === 'icon')?.value;
	if (!url || new URL(url).protocol !== 'https:' || new URL(url).hostname !== HOST) return null;
	const res = await fetchFn(url, { signal: AbortSignal.timeout(10_000) });
	if (!res.ok) return null;
	const data = Buffer.from(await res.arrayBuffer());
	if (data.length > MAX_BYTES || imageExtension('image/jpeg', data) !== 'jpg') return null;
	const path = join(uploadsDir(), file);
	mkdirSync(uploadsDir(), { recursive: true });
	// Jamais de fichier à moitié écrit sous son nom définitif.
	writeFileSync(`${path}.tmp`, data);
	renameSync(`${path}.tmp`, path);
	return file;
}

/**
 * Fichier de l'icône d'un objet de la banque ou d'un objet avec un prix (recherche Auktionshaus du
 * fork), ou null (objet inconnu, icône indisponible).
 */
export async function itemIcon(id: number, fetchFn: typeof fetch = fetch): Promise<string | null> {
	const { hasPrice } = await import('./price-check');
	if (!getGuildBank()?.tabs.some((t) => t.items.some((i) => i.id === id)) && !hasPrice(id)) return null;
	const file = `objet-${id}.jpg`;
	if (existsSync(join(uploadsDir(), file))) return file;
	if (Date.now() - (failed.get(id) ?? 0) < RETRY_MS) return null;
	let job = pending.get(id);
	if (!job) {
		job = slot(() => download(id, file, fetchFn))
			.catch(() => null)
			.then((found) => {
				if (found) failed.delete(id);
				else failed.set(id, Date.now());
				return found;
			})
			.finally(() => pending.delete(id));
		pending.set(id, job);
	}
	return job;
}
