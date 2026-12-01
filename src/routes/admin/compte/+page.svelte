<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	const discordAdmins = $derived(data.discordAccounts.filter((a) => a.instanceAdmin));
	const others = $derived(data.discordAccounts.filter((a) => !a.instanceAdmin));
</script>

<h1>Lokales Admin-Konto</h1>
<p class="muted">Benutzername: <strong>{data.username}</strong></p>

{#if data.mustChangePassword}
	<p class="notice warn">
		Willkommen! Dein Konto wurde mit einem <strong>vorläufigen Passwort</strong> erstellt: Wähle dein eigenes, um auf den Rest
		der Verwaltung zuzugreifen.
	</p>
{/if}
{#if form?.saved}<p class="notice ok">Passwort geändert. Die anderen Admin-Sitzungen wurden abgemeldet.</p>{/if}

<form method="POST" action="?/password" class="card form">
	<h2>{data.mustChangePassword ? 'Wähle dein Passwort' : 'Passwort ändern'}</h2>
	<div>
		<label for="current">{data.mustChangePassword ? 'Vorläufiges Passwort' : 'Aktuelles Passwort'}</label>
		<input id="current" name="current" type="password" required autocomplete="current-password" />
		{#if form?.errors?.current}<p class="error">{form.errors.current}</p>{/if}
	</div>
	<div>
		<label for="password">Neues Passwort (mind. 12 Zeichen)</label>
		<input id="password" name="password" type="password" required minlength="12" autocomplete="new-password" />
		{#if form?.errors?.password}<p class="error">{form.errors.password}</p>{/if}
	</div>
	<div>
		<label for="confirm">Bestätigung</label>
		<input id="confirm" name="confirm" type="password" required minlength="12" autocomplete="new-password" />
		{#if form?.errors?.confirm}<p class="error">{form.errors.confirm}</p>{/if}
	</div>
	<div class="row"><button>Passwort ändern</button></div>
</form>

{#if !data.mustChangePassword}
	<section class="card admins">
		<h2>Lokale Admin-Konten</h2>
		<p class="muted small">
			Ein Admin hat alle Rechte, ohne Offizier zu sein: Bewerbungen und Abstimmungen, Offiziersnotizen, Protokoll, Discord-Verbindung
			und Bot-Token, Raid-Helper-Schlüssel, Discord-Rollen. Jeder hat sein eigenes Konto: Das Protokoll zeigt, wer was getan hat.
			Die lokalen Konten bleiben der Notfallzugang, falls Discord nicht mehr antwortet.
		</p>

		<ul>
			{#each data.admins as a (a.id)}
				<li>
					<span>
						<strong>{a.username}</strong>
						{#if a.id === data.adminId}<span class="badge">dir</span>{/if}
						{#if a.mustChangePassword}<span class="badge pending">vorläufigen Passwort</span>{/if}
						<span class="muted small">
							{a.createdBy ? `hinzugefügt von ${a.createdBy}` : 'Installationskonto'}{a.createdAt ? `, am ${day.format(a.createdAt)}` : ''}
						</span>
					</span>
					{#if a.id !== data.adminId && data.admins.length > 1}
						<form
							method="POST"
							action="?/remove"
							use:enhance={({ cancel }) => {
								if (!window.confirm(`Admin ${a.username} entfernen? Seine Sitzungen werden sofort beendet.`)) cancel();
							}}
						>
							<input type="hidden" name="id" value={a.id} />
							<button class="danger small-button">Entfernen</button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
		{#if form?.removeError}<p class="error">{form.removeError}</p>{/if}
		{#if form?.removed}<p class="ok-text">Admin {form.removed} entfernt.</p>{/if}

		{#if form?.added}
			<div class="card created">
				<p>
					Konto <strong>{form.added.username}</strong> erstellt. Gib ihm dieses vorläufige Passwort auf privatem Weg weiter (es wird
					nicht mehr angezeigt); er muss es bei seiner ersten Anmeldung ändern unter <code>/admin/connexion</code>:
				</p>
				<p class="secret"><code>{form.added.password}</code></p>
			</div>
		{/if}

		<form method="POST" action="?/add" class="row add" use:enhance>
			<div>
				<label for="username">Admin hinzufügen: Benutzername</label>
				<input id="username" name="username" required pattern={'[a-zA-Z0-9._\\-]{3,32}'} value={form?.username ?? ''} autocomplete="off" />
				{#if form?.addError}<p class="error">{form.addError}</p>{/if}
			</div>
			<button>Konto erstellen</button>
		</form>
	</section>

	<section class="card admins">
		<h2>Discord-Admins</h2>
		<p class="muted small">
			Ein hier festgelegter Spieler hat mit seiner normalen Discord-Anmeldung Admin-Rechte, auch wenn er kein Offizier ist:
			Das lokale Konto wird im Alltag nicht mehr gebraucht. Nur ein lokales Admin-Konto kann einen Discord-Admin ernennen oder entfernen.
		</p>
		{#if discordAdmins.length}
			<ul>
				{#each discordAdmins as a (a.id)}
					<li>
						<span><strong>{a.displayName}</strong> <span class="muted small">@{a.username}</span></span>
						<form method="POST" action="?/discordAdmin" use:enhance>
							<input type="hidden" name="id" value={a.id} />
							<input type="hidden" name="grant" value="0" />
							<button class="danger small-button">Entfernen</button>
						</form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted small">Noch keine Discord-Admins.</p>
		{/if}
		{#if form?.discordError}<p class="error">{form.discordError}</p>{/if}
		{#if form?.discordChanged}
			<p class="ok-text">{form.discordChanged} {form.granted ? 'ist jetzt Instanz-Admin.' : 'ist kein Instanz-Admin mehr.'}</p>
		{/if}
		{#if others.length}
			<form method="POST" action="?/discordAdmin" class="row add" use:enhance>
				<input type="hidden" name="grant" value="1" />
				<div>
					<label for="discord-admin">Zum Admin ernennen (Konten, die sich schon angemeldet haben)</label>
					<select id="discord-admin" name="id" required>
						<option value="">Spieler auswählen…</option>
						{#each others as a (a.id)}<option value={a.id}>{a.displayName} (@{a.username})</option>{/each}
					</select>
				</div>
				<button>Zum Admin ernennen</button>
			</form>
		{/if}
	</section>
{/if}

<style>
	.form {
		display: grid;
		gap: 1rem;
		max-width: 28rem;
	}
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.admins {
		display: grid;
		gap: 0.75rem;
		margin-top: 1.5rem;
		max-width: 40rem;
	}
	.admins p {
		margin: 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.4rem 0;
		border-bottom: 1px solid var(--border);
	}
	li > span {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	.badge.pending {
		color: var(--gold);
	}
	.small {
		font-size: 0.85rem;
	}
	.small-button {
		padding: 0.25rem 0.65rem;
		font-size: 0.85rem;
	}
	.add {
		align-items: flex-end;
		gap: 0.75rem;
	}
	.add input,
	.add select {
		width: auto;
	}
	.created {
		border-color: var(--gold);
		display: grid;
		gap: 0.5rem;
	}
	.secret code {
		font-size: 1.05rem;
		user-select: all;
	}
	.ok-text {
		color: var(--gold);
	}
</style>
