import { botReady, logAction, postMessage, type Embed } from './bot';
import { getGuild, getGuildInfo, getGuildInfoChannel, setGuildInfo } from './settings';

// Nachricht des Tages (MOTD) und Gildeninformationen aus dem Spiel, vom Addon InnkeeperSync ab
// 1.5.0 exportiert. Die Startseite zeigt sie angemeldeten Mitgliedern; bei einer Änderung postet
// der Bot sie im gewählten Kanal (Admin → Newsfeeds).

export function guildInfoEmbed(info: { motd: string | null; info: string | null }, changed: { motd: boolean; info: boolean }): Embed {
	const guild = getGuild();
	const fields: NonNullable<Embed['fields']> = [];
	if (changed.motd) fields.push({ name: 'Nachricht des Tages', value: info.motd || '*(leer)*' });
	if (changed.info) fields.push({ name: 'Gildeninformationen', value: (info.info || '*(leer)*').slice(0, 1024) });
	return { title: `Neu in der Gilde${guild?.name ? ` ${guild.name}` : ''}`, color: 0xe8c26a, fields };
}

/**
 * Übernimmt MOTD und Gildeninformationen eines Exports. Ein älterer Export ändert nichts. Bei einer
 * Änderung (nicht beim allerersten Mal) postet der Bot sie, falls ein Kanal gewählt ist.
 */
export async function updateGuildInfo(next: { motd: string | null; info: string | null }, by: string | null, at: number) {
	const before = getGuildInfo();
	if (before && at < before.at) return false;
	const changed = { motd: (before?.motd ?? null) !== next.motd, info: (before?.info ?? null) !== next.info };
	setGuildInfo({ ...next, at, by });
	if (!before || (!changed.motd && !changed.info)) return false;
	logAction(`📜 Gildennachricht geändert (laut Export von ${by ?? 'unbekannt'})`);
	const channel = getGuildInfoChannel();
	if (channel && botReady()) await postMessage(channel, { embeds: [guildInfoEmbed(next, changed)] });
	return true;
}
