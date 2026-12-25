import { error, fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { currentPause } from '$lib/activity';
import { audit } from '$lib/server/audit';
import { canEdit, characterTarget, deleteCharacter, getCharacter, listCharacters, setMain } from '$lib/server/characters';
import { db, schema } from '$lib/server/db';
import { homonyms } from '$lib/server/game-import';
import { requireUser } from '$lib/server/guards';
import { endPause, parsePause, setPause } from '$lib/server/pause';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const user = requireUser(locals);
	const characters = listCharacters(user.id);
	const account = db().select().from(schema.users).where(eq(schema.users.discordId, user.id)).get();
	return { pause: account ? currentPause(account) : null, characters, homonyms: homonyms(characters.map((c) => c.id)) };
};

async function editableFromForm(locals: App.Locals, request: Request) {
	const character = getCharacter(Number((await request.formData()).get('id')));
	if (!character) error(404, 'Charakter nicht gefunden');
	if (!canEdit(locals, character)) error(403);
	return character;
}

export const actions: Actions = {
	// Toujours le compte connecté : le formulaire ne désigne personne.
	pause: async ({ locals, request }) => {
		const user = requireUser(locals);
		const pause = parsePause(await request.formData());
		if ('error' in pause) return fail(400, { message: pause.error });
		setPause(user.id, pause);
	},
	resume: ({ locals }) => {
		endPause(requireUser(locals).id);
	},
	setMain: async ({ locals, request }) => {
		const character = await editableFromForm(locals, request);
		setMain(character);
		if (character.userId !== locals.user?.id) audit(locals, 'character.set-main', characterTarget(character));
	},
	delete: async ({ locals, request }) => {
		const character = await editableFromForm(locals, request);
		const target = characterTarget(character);
		const message = deleteCharacter(character);
		if (message) return fail(400, { message });
		if (character.userId !== locals.user?.id) audit(locals, 'character.delete', { label: target.label });
	}
};
