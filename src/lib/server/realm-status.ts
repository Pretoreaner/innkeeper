import { z } from 'zod';
import { LOCALE } from '$lib/lang';
import { getDynamic } from './battlenet';
import { botReady, postMessage, type Embed } from './bot';
import { getBattlenet, getRealmStatus, getRealmWatch, setRealmStatus, type RealmStatus } from './settings';

// Serverstatus: Forever hat keine Realms, sondern Regeltypen (PvP, Normal, Rollenspiel …) je
// Region, jeweils mit einem Status bei Battle.net (/data/wow/ruleset/{id}). Alle paar Minuten
// prüfen; fällt einer aus oder ist er wieder da, meldet der Bot es im gewählten Kanal. Erst wenn
// zwei Prüfungen hintereinander denselben neuen Status zeigen, damit ein kurzer Aussetzer der API
// keinen Fehlalarm auslöst. Antwortet Battle.net gar nicht, gilt das nicht als „down“.

const CHECK_EVERY_MS = 3 * 60_000;

const indexSchema = z.object({ rulesets: z.array(z.object({ id: z.number().int() })).default([]) });
const rulesetSchema = z.object({
	id: z.number().int(),
	name: z.string(),
	// Wie bei den Realms von Retail: { type: 'UP' | 'DOWN', name }; zur Sicherheit auch ein Text.
	status: z.union([z.object({ type: z.string().nullish(), name: z.string().nullish() }), z.string()]).nullish()
});

export interface RulesetState {
	id: number;
	name: string;
	up: boolean | null;
	statusName: string | null;
}

export async function readRulesets(fetchFn: typeof fetch = fetch): Promise<RulesetState[]> {
	const index = indexSchema.parse((await getDynamic('/data/wow/ruleset/index', fetchFn)) ?? {});
	const result: RulesetState[] = [];
	for (const { id } of index.rulesets.toSorted((a, b) => a.id - b.id)) {
		const r = rulesetSchema.parse(await getDynamic(`/data/wow/ruleset/${id}`, fetchFn));
		const type = typeof r.status === 'string' ? r.status : (r.status?.type ?? null);
		const statusName = typeof r.status === 'string' ? r.status : (r.status?.name ?? null);
		result.push({ id: r.id, name: r.name, up: type ? type.toUpperCase() === 'UP' : null, statusName });
	}
	return result;
}

const minutes = (ms: number) => {
	const m = Math.max(1, Math.round(ms / 60_000));
	return m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`;
};

function changeEmbed(r: RulesetState, region: string, since: number | null, now: number): Embed {
	const at = new Date(now).toLocaleTimeString(LOCALE.bcp47, { hour: '2-digit', minute: '2-digit' });
	return r.up
		? {
				title: `🟢 ${r.name} (${region.toUpperCase()}) ist wieder verfügbar`,
				description: since ? `Seit ${at} wieder erreichbar, nach ${minutes(now - since)} Ausfall.` : `Seit ${at} wieder erreichbar.`,
				color: 0x2ecc71
			}
		: {
				title: `🔴 ${r.name} (${region.toUpperCase()}) ist nicht verfügbar`,
				description: `Battle.net meldet seit ${at}: ${r.statusName ?? 'down'}. Der Bot meldet sich, sobald der Server wieder da ist.`,
				color: 0xe74c3c
			};
}

/**
 * Eine Prüfung: neue Zustände merken und Änderungen melden. Gibt die gemeldeten Änderungen zurück.
 * `watched`: nur diese Regeltypen (leer: alle).
 */
export async function checkRealmStatus(fetchFn: typeof fetch = fetch, now = Date.now()) {
	const watch = getRealmWatch();
	const battlenet = getBattlenet();
	if (!watch.channelId || !battlenet || !botReady()) return [];
	const rulesets = (await readRulesets(fetchFn)).filter((r) => !watch.rulesets.length || watch.rulesets.includes(r.id));
	const known = getRealmStatus();
	const next: RealmStatus = { at: now, rulesets: {} };
	const changed: RulesetState[] = [];
	for (const r of rulesets) {
		const before = known?.rulesets[r.id];
		if (r.up === null) {
			if (before) next.rulesets[r.id] = before;
			continue;
		}
		if (!before) {
			// Erste Prüfung: nur merken.
			next.rulesets[r.id] = { up: r.up, since: now, pending: null };
			continue;
		}
		if (r.up === before.up) {
			next.rulesets[r.id] = { ...before, pending: null };
			continue;
		}
		// Neuer Zustand: erst beim zweiten Mal in Folge melden.
		if (before.pending !== r.up) {
			next.rulesets[r.id] = { ...before, pending: r.up };
			continue;
		}
		const downSince = r.up ? before.since : null;
		await postMessage(watch.channelId, { embeds: [changeEmbed(r, battlenet.region, downSince, now)] });
		next.rulesets[r.id] = { up: r.up, since: now, pending: null };
		changed.push(r);
	}
	setRealmStatus(next);
	return changed;
}

/** Aktuelle Zustände für /status und die Admin-Seite. */
export async function currentStatus(fetchFn: typeof fetch = fetch) {
	const battlenet = getBattlenet();
	if (!battlenet) return null;
	return { region: battlenet.region, rulesets: await readRulesets(fetchFn) };
}

export function statusEmbed(status: { region: string; rulesets: RulesetState[] }): Embed {
	return {
		title: `Serverstatus WoW: Forever (${status.region.toUpperCase()})`,
		color: status.rulesets.every((r) => r.up !== false) ? 0x2ecc71 : 0xe74c3c,
		description: status.rulesets.map((r) => `${r.up === null ? '⚪' : r.up ? '🟢' : '🔴'} **${r.name}**: ${r.statusName ?? (r.up ? 'verfügbar' : 'unbekannt')}`).join('\n') || 'Keine Angaben.'
	};
}

let running = false;
export function startRealmStatusSchedule() {
	if (process.env.VITEST) return;
	const tick = async () => {
		if (running) return;
		running = true;
		try {
			await checkRealmStatus();
		} catch (e) {
			console.warn('Serverstatus:', e instanceof Error ? e.message : e);
		} finally {
			running = false;
		}
	};
	setTimeout(tick, 90_000).unref();
	setInterval(tick, CHECK_EVERY_MS).unref();
}
