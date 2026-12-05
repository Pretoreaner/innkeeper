import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { env } from '$env/dynamic/private';
import { getActivity, getInstance, imageMap, imageKeys } from '$lib/activities';
import { IMAGE_TYPES, imageExtension, uploadsDir } from './guild-form';
import { getActivityImages, setActivityImages } from './settings';

// Images des sorties : une par instance ou par type d'activité. Chaque instance a une image
// officielle livrée avec le site ; la guilde peut la remplacer, ou envoyer celle d'un type de
// sortie. Servies publiquement : Discord les récupère pour l'affichage de l'événement Raid-Helper.

const MAX_BYTES = 2 * 1024 * 1024;

export const isImageKey = (key: string) => {
	const [kind, id] = key.split(':');
	return (kind === 'instance' && Boolean(getInstance(id))) || (kind === 'activity' && Boolean(getActivity(id)));
};

/** Enregistre l'image d'une clé ; renvoie un message d'erreur ou null. */
export async function saveActivityImage(key: string, file: File) {
	if (!isImageKey(key)) return 'Instance ou activité inconnue.';
	if (!IMAGE_TYPES[file.type]) return 'Format accepté : PNG, JPEG ou WebP';
	if (file.size > MAX_BYTES) return 'Image trop lourde (2 Mo maximum)';
	const data = Buffer.from(await file.arrayBuffer());
	const ext = imageExtension(file.type, data);
	if (!ext) return 'Format accepté : PNG, JPEG ou WebP (le fichier n’est pas une image de ce type)';
	const images = getActivityImages();
	const dir = uploadsDir();
	mkdirSync(dir, { recursive: true });
	// Nom nouveau à chaque envoi : Discord et les navigateurs ne gardent pas l'ancienne en cache.
	const name = `sortie-${key.replace(':', '-')}-${Date.now()}.${ext}`;
	writeFileSync(join(dir, name), data);
	if (images[key]) rmSync(join(dir, images[key]), { force: true });
	setActivityImages({ ...images, [key]: name });
	return null;
}

export function removeActivityImage(key: string) {
	const images = getActivityImages();
	if (!images[key]) return;
	rmSync(join(uploadsDir(), images[key]), { force: true });
	const { [key]: _removed, ...rest } = images;
	setActivityImages(rest);
}

/** Fichier d'image publié, ou undefined (seuls les fichiers enregistrés sont servis). */
export const publishedImage = (file: string) => (Object.values(getActivityImages()).includes(file) ? file : undefined);

/** Images à afficher par clé : celles de la guilde, sinon l'image officielle de l'instance. */
export const outingImages = () => imageMap(getActivityImages());

/**
 * Adresse publique de l'image d'une sortie : celle de l'instance (envoyée par la guilde, sinon
 * officielle), sinon celle de l'activité.
 */
export function activityImageUrl(activity: string | null, instance: string | null) {
	const images = outingImages();
	const path = imageKeys(activity, instance)
		.map((k) => images[k])
		.find(Boolean);
	return path && env.ORIGIN ? `${env.ORIGIN}${path}` : null;
}
