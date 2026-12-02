import { env } from '$env/dynamic/private';
import { handlePriceMessage, type DiscordMessage } from './price-check';
import { handleMemberJoin, type MemberJoin } from './rank-roles';
import { handleInteraction, registerCommands, type Interaction } from './slash-commands';
import { getDiscord, getGuild, getJoinRole, getPriceChannel } from './settings';

// Präsenz des Bots: Discord zeigt einen Bot nur als „online“, solange er mit dem Gateway
// (WebSocket) verbunden ist. Der Rest der Seite nutzt weiter nur die REST-API. Ist ein Preiskanal
// eingerichtet (price-check.ts), empfängt die Verbindung auch Nachrichten (Intents GUILD_MESSAGES
// und MESSAGE_CONTENT); sonst keine Ereignisse.
// WebSocket ist in Node 22 eingebaut: keine zusätzliche Abhängigkeit.

const GATEWAY = 'wss://gateway.discord.gg/?v=10&encoding=json';
const CHECK_EVERY_MS = 60_000;
// Schließcodes, bei denen ein neuer Versuch mit demselben Token sinnlos ist (Token ungültig…).
const FATAL = new Set([4004, 4010, 4011, 4012, 4013]);
// 4014: Intents nicht erlaubt (Message Content Intent im Entwicklerportal nicht aktiviert).
const DISALLOWED_INTENTS = 4014;
const GUILD_MEMBERS = 1 << 1;
const GUILD_MESSAGES = 1 << 9;
const MESSAGE_CONTENT = 1 << 15;

type State = 'offline' | 'connecting' | 'online';
let ws: WebSocket | null = null;
let state: State = 'offline';
let lastError: string | null = null;
let currentToken: string | null = null;
let failedToken: string | null = null;
let heartbeat: NodeJS.Timeout | null = null;
let seq: number | null = null;
let acked = true;
let currentIntents = 0;
// Discord hat die Nachrichten-Intents abgelehnt: ohne sie weiter verbinden, bis sich etwas ändert.
let intentsDenied = false;

/** Intents für die aktuelle Konfiguration: Nachrichten nur mit Preiskanal. */
const wantedIntents = () =>
	intentsDenied ? 0 : (getPriceChannel() ? GUILD_MESSAGES | MESSAGE_CONTENT : 0) | (getJoinRole() ? GUILD_MEMBERS : 0);
const DENIED_TEXT =
	'Preisabfrage und Beitrittsrolle aus: Im Entwicklerportal (Tab Bot) „Message Content Intent“ und „Server Members Intent“ einschalten.';

export const gatewayStatus = () => ({ state, error: lastError });

function statusText() {
	const host = (() => {
		try {
			return env.ORIGIN ? new URL(env.ORIGIN).host : null;
		} catch {
			return null;
		}
	})();
	return host ?? getGuild()?.name ?? 'Gildenportal';
}

function cleanup() {
	if (heartbeat) clearInterval(heartbeat);
	heartbeat = null;
	ws = null;
	seq = null;
	state = 'offline';
}

function send(payload: unknown) {
	if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}

function connect(token: string) {
	currentToken = token;
	const intents = wantedIntents();
	currentIntents = intents;
	state = 'connecting';
	const socket = new WebSocket(GATEWAY);
	ws = socket;
	socket.onmessage = (event) => {
		if (socket !== ws) return;
		let msg: { op: number; d: unknown; s: number | null; t: string | null };
		try {
			msg = JSON.parse(String(event.data));
		} catch {
			return;
		}
		if (msg.s != null) seq = msg.s;
		switch (msg.op) {
			case 10: {
				// Hello: Herzschlag starten, dann anmelden.
				const interval = (msg.d as { heartbeat_interval: number }).heartbeat_interval;
				acked = true;
				heartbeat = setInterval(() => {
					// Keine Bestätigung seit dem letzten Herzschlag: Verbindung tot, neu aufbauen.
					if (!acked) return socket.close(4000, 'heartbeat timeout');
					acked = false;
					send({ op: 1, d: seq });
				}, interval);
				heartbeat.unref();
				send({
					op: 2,
					d: {
						token,
						intents,
						properties: { os: 'linux', browser: 'innkeeper', device: 'innkeeper' },
						presence: { status: 'online', since: null, afk: false, activities: [{ name: 'Gildenportal', type: 4, state: statusText() }] }
					}
				});
				break;
			}
			case 11:
				acked = true;
				break;
			case 1:
				send({ op: 1, d: seq });
				break;
			case 0:
				if (msg.t === 'READY') {
					state = 'online';
					lastError = intentsDenied ? DENIED_TEXT : null;
					registerCommands().catch((e) => console.warn('Slash-Befehle:', e instanceof Error ? e.message : e));
				} else if (msg.t === 'INTERACTION_CREATE')
					handleInteraction(msg.d as Interaction).catch((e) => console.warn('Slash-Befehl:', e instanceof Error ? e.message : e));
				else if (msg.t === 'GUILD_MEMBER_ADD')
					handleMemberJoin(msg.d as MemberJoin).catch((e) => console.warn('Beitrittsrolle:', e instanceof Error ? e.message : e));
				else if (msg.t === 'MESSAGE_CREATE')
					handlePriceMessage(msg.d as DiscordMessage).catch((e) => console.warn('Preisabfrage:', e instanceof Error ? e.message : e));
				break;
			case 7: // Discord verlangt eine neue Verbindung.
			case 9: // Sitzung ungültig.
				socket.close(4000, 'reconnect');
				break;
		}
	};
	socket.onclose = (event) => {
		if (socket !== ws) return;
		if (event.code === DISALLOWED_INTENTS) {
			intentsDenied = true;
			lastError = DENIED_TEXT;
			console.warn(`Discord-Gateway: ${lastError}`);
		} else if (FATAL.has(event.code)) {
			failedToken = token;
			lastError = event.code === 4004 ? 'Discord lehnt das Bot-Token ab.' : `Discord hat die Verbindung abgelehnt (Code ${event.code}).`;
			console.warn(`Discord-Gateway: ${lastError}`);
		} else if (event.code !== 1000) lastError = `Verbindung getrennt (Code ${event.code}), neuer Versuch in Kürze.`;
		cleanup();
	};
	socket.onerror = () => {
		lastError = 'Discord-Gateway nicht erreichbar, neuer Versuch in Kürze.';
	};
}

/** Prüft regelmäßig: Token vorhanden → verbunden bleiben; Token geändert → neu verbinden. */
function check() {
	const token = getDiscord()?.botToken ?? null;
	if (ws && (token !== currentToken || wantedIntents() !== currentIntents)) {
		ws.close(1000, 'reconfigured');
		cleanup();
	}
	if (!token) {
		currentToken = null;
		return;
	}
	if (ws || token === failedToken) return;
	if (typeof WebSocket === 'undefined') {
		lastError = 'Diese Node-Version kennt kein WebSocket.';
		return;
	}
	connect(token);
}

export function startGateway() {
	if (process.env.VITEST) return;
	setTimeout(check, 5_000).unref();
	setInterval(check, CHECK_EVERY_MS).unref();
}

/** Nach dem Speichern der Discord-Verbindung: sofort mit dem neuen Token verbinden. */
export function refreshGateway() {
	if (process.env.VITEST) return;
	failedToken = null;
	intentsDenied = false;
	check();
}
