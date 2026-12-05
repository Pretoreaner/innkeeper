/** « Le Pacte des Anciens » → « le-pacte-des-anciens », comme dans l'adresse de l'Armurerie. */
export const slugify = (name: string) =>
	name
		.trim()
		.toLocaleLowerCase('fr')
		.replace(/['’]/g, '')
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-|-$/g, '');
