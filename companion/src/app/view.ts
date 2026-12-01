import type { Whoami } from '../core/api';
import type { Config } from '../core/config';
import type { EngineState } from '../core/engine';
import type { Actions } from './app';

// Fenêtre d'InnkeeperSync, construite en DOM : rien de ce qui vient du site n'est inséré comme du HTML.

export interface View {
	connected: Config | null;
	pending: (Whoami & { siteUrl: string }) | null;
	error: string | null;
	engine: EngineState;
	autostart: boolean;
	canAutostart: boolean;
	version: string;
	updates: {
		/** Nouvelle version disponible, ou null. */
		version: string | null;
		checking: boolean;
		/** Vérification demandée à la main : rien de nouveau. */
		upToDate: boolean;
		/** Téléchargement ou installation en cours. */
		progress: string | null;
		error: string | null;
	};
}

type Child = Node | string | null | false | undefined | Child[];

function h(tag: string, props: Record<string, unknown> = {}, ...children: Child[]) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) {
		if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
		else if (k === 'class') el.className = String(v);
		else if (k === 'checked') (el as HTMLInputElement).checked = Boolean(v);
		else if (v === true) el.setAttribute(k, '');
		else if (v !== false && v != null) el.setAttribute(k, String(v));
	}
	const add = (c: Child) => {
		if (Array.isArray(c)) c.forEach(add);
		else if (c != null && c !== false) el.append(c);
	};
	children.forEach(add);
	return el;
}

const host = (url: string) => new URL(url).host;
const time = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const day = (ms: number) =>
	new Date().toDateString() === new Date(ms).toDateString() ? `heute um ${time(ms)}` : new Date(ms).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const scopeText = (scope: 'guild' | 'own') => (scope === 'guild' ? 'Offiziersschlüssel: ganze Gilde' : 'Mitgliedsschlüssel: deine Charaktere');
const errorLine = (v: View) => (v.error ? h('p', { class: 'error' }, v.error) : null);

/** Pas encore relié : expliquer le bouton du site, avec la clé à coller en secours. */
function welcome(v: View, a: Actions) {
	const site = h('input', { type: 'text', name: 'site', placeholder: 'meine-gilde.de', required: true }) as HTMLInputElement;
	const token = h('input', { type: 'password', name: 'token', placeholder: 'iks_…', required: true }) as HTMLInputElement;
	const form = h(
		'form',
		{
			onsubmit: (e: Event) => {
				e.preventDefault();
				void a.manual(site.value, token.value);
			}
		},
		h('label', {}, 'Adresse der Seite', site),
		h('label', {}, 'Synchronisationsschlüssel', token),
		h('div', { class: 'row' }, h('button', {}, 'Verbinden'))
	);
	return [
		h(
			'section',
			{ class: 'card' },
			h('h2', {}, 'InnkeeperSync mit deiner Gilde verbinden'),
			h(
				'ol',
				{},
				h('li', {}, 'Öffne die Seite deiner Gilde und melde dich an.'),
				h('li', {}, 'Geh zu ', h('strong', {}, 'Meine Charaktere → Automatische Synchronisierung'), '.'),
				h('li', {}, 'Klicke auf ', h('strong', {}, 'InnkeeperSync verbinden'), ': Dieses Fenster fragt dich dann nach einer Bestätigung.')
			)
		),
		errorLine(v),
		h('details', { class: 'card' }, h('summary', {}, 'Ich habe einen Schlüssel zum Einfügen'), form)
	];
}

/** Lien reçu du site : on montre exactement à quel site la synchronisation va s'envoyer. */
function confirm(v: View, a: Actions) {
	const p = v.pending!;
	return [
		h(
			'section',
			{ class: 'card confirm' },
			h('p', { class: 'muted' }, 'InnkeeperSync verbinden mit:'),
			h('p', { class: 'site' }, p.guild ?? host(p.siteUrl)),
			h('p', {}, host(p.siteUrl), ' · ', p.player),
			h('p', { class: 'muted small' }, `${scopeText(p.scope)}. Verbinde nur die Seite deiner Gilde.`),
			h('div', { class: 'row' }, h('button', { onclick: () => void a.confirm() }, 'Verbinden'), h('button', { class: 'secondary', onclick: a.cancel }, 'Annuler'))
		)
	];
}

function statusCard(v: View, a: Actions) {
	const e = v.engine;
	const n = e.files.length;
	const [tone, title, text] = {
		'no-game': ['warn', 'Spielordner nicht gefunden', 'Gib den Ordner von World of Warcraft an, damit der Export des Addons gefunden wird.'],
		waiting: [
			'',
			'Wartet auf das Spiel',
			n ? `Im Spiel: tippe /innkeeper, dann /reload oder logge dich aus. ${n} ${n > 1 ? 'Konten' : 'Konto'} überwacht.` : 'Noch kein Export des Addons: Tippe im Spiel /innkeeper und dann /reload.'
		],
		synced: ['ok', 'Synchronisiert', e.lastSyncAt ? `Letzte Übertragung ${day(e.lastSyncAt)}.` : ''],
		retrying: ['warn', 'Neuer Versuch in Kürze', e.detail ?? ''],
		refused: ['bad', 'Schlüssel abgelehnt', `${e.detail ?? ''} Verbinde InnkeeperSync erneut über die Seite.`]
	}[e.status];
	return h(
		'section',
		{ class: 'card status' },
		h('span', { class: `dot ${tone}` }),
		h('h2', {}, title),
		h('p', { class: 'muted small' }, text),
		e.status === 'no-game' && h('div', { class: 'actions' }, h('button', { onclick: () => void a.chooseFolder() }, 'Ordner wählen')),
		e.status === 'refused' && h('div', { class: 'actions' }, h('button', { onclick: () => void a.disconnect() }, 'Neu verbinden'))
	);
}

function connected(v: View, a: Actions) {
	const c = v.connected!;
	const events = v.engine.events;
	return [
		statusCard(v, a),
		errorLine(v),
		events.length > 0 &&
			h(
				'section',
				{ class: 'card' },
				h('h2', {}, 'Letzte Übertragungen'),
				h('ul', { class: 'events' }, events.map((ev) => h('li', {}, h('time', {}, time(ev.at)), h('span', { class: ev.ok ? '' : 'bad' }, `${ev.account} : ${ev.message}`))))
			),
		h(
			'section',
			{ class: 'card' },
			h('h2', {}, 'Einstellungen'),
			h('div', {}, h('p', { class: 'muted small' }, 'Ordner von World of Warcraft'), h('p', { class: 'path' }, c.gameDir || 'nicht gewählt')),
			h('div', { class: 'row' }, h('button', { class: 'secondary', onclick: () => void a.chooseFolder() }, 'Ordner ändern')),
			v.canAutostart &&
				h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: v.autostart, onchange: (e: Event) => void a.setAutostart((e.target as HTMLInputElement).checked) }), 'Mit Windows starten'),
			h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.notify, onchange: (e: Event) => void a.setNotify((e.target as HTMLInputElement).checked) }), 'Benachrichtigen, wenn Charaktere aktualisiert werden')
		),
		h('div', { class: 'row' }, h('button', { class: 'secondary', onclick: () => void a.openSite() }, 'Seite öffnen'), h('button', { class: 'link', onclick: () => void a.disconnect() }, 'Trennen'))
	];
}

/** Nouvelle version : un encadré en haut de la fenêtre, avec le bouton. */
function updateBanner(v: View, a: Actions) {
	const u = v.updates;
	if (!u.version) return u.error ? h('p', { class: 'error' }, u.error) : null;
	return h(
		'section',
		{ class: 'card update' },
		h('div', {}, h('h2', {}, `Version ${u.version} verfügbar`), h('p', { class: 'muted small' }, u.progress ?? 'Die App startet nach dem Update neu.')),
		u.progress ? null : h('button', { onclick: () => void a.installUpdate() }, 'Aktualisieren'),
		u.error ? h('p', { class: 'error' }, u.error) : null
	);
}

function footer(v: View, a: Actions) {
	const u = v.updates;
	const check = u.checking
		? h('span', {}, ' · wird geprüft…')
		: u.upToDate
			? h('span', {}, ' · aktuell ✔')
			: u.version
				? null
				: h('span', {}, ' · ', h('button', { class: 'link', onclick: () => void a.checkUpdate() }, 'Nach Update suchen'));
	return [h('span', {}, v.version ? `Version ${v.version}` : '', check), h('span', {}, 'Das Schließen des Fensters beendet die Synchronisierung nicht')];
}

export function render(v: View, a: Actions) {
	const c = v.connected;
	document.getElementById('who')!.textContent = c ? `${c.guild ?? host(c.siteUrl)} · ${c.player} · ${scopeText(c.scope)}` : 'Synchronisierung mit der Seite deiner Gilde';
	const parts = [updateBanner(v, a), ...(v.pending ? confirm(v, a) : c ? connected(v, a) : welcome(v, a))];
	document.getElementById('view')!.replaceChildren(...(parts.filter(Boolean) as Node[]));
	document.getElementById('foot')!.replaceChildren(...footer(v, a));
}
