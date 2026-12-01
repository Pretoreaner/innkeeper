import { env } from '$env/dynamic/private';
import { getDiscord, getGuild } from './settings';

// Präsenz des Bots: Discord zeigt einen Bot nur als „online“, solange er mit dem Gateway
// (WebSocket) verbunden ist. Der Rest der Seite nutzt weiter nur die REST-API; diese Verbindung
// empfängt keine Ereignisse (Intents 0), sie hält nur den Status „online“ und einen Statustext.
// WebSocket ist in Node 22 eingebaut: keine zusätzliche Abhängigkeit.

const GATEWAY = 'wss://gateway.discord.gg/?v=10&encoding=json';
const CHECK_EVERY_MS = 60_000;
// Schließcodes, bei denen ein neuer Versuch mit demselben Token sinnlos ist (Token ungültig…).
const FATAL = new Set([4004, 4010, 4011, 4012, 4013, 4014]);

type State = 'offline' | 'connecting' | 'online';
let ws: WebSocket | null = null;
let state: State = 'offline';
let lastError: string | null = null;
let currentToken: string | null = null;
let failedToken: string | null = null;
let heartbeat: NodeJS.Timeout | null = null;
let seq: number | null = null;
let acked = true;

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
						intents: 0,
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
					lastError = null;
				}
				break;
			case 7: // Discord verlangt eine neue Verbindung.
			case 9: // Sitzung ungültig.
				socket.close(4000, 'reconnect');
				break;
		}
	};
	socket.onclose = (event) => {
		if (socket !== ws) return;
		if (FATAL.has(event.code)) {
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
	if (ws && token !== currentToken) {
		ws.close(1000, 'token changed');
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
	check();
}
