<script lang="ts">
	let { form } = $props();
</script>

<form method="POST" class="card form">
	<p>
		Willkommen! Erstelle zuerst das <strong>lokale Admin-Konto</strong> dieser Instanz. Es dient zur Einrichtung der
		Seite und bleibt nutzbar, falls die Discord-Anmeldung nicht mehr funktioniert. Die Spieler melden sich mit Discord an.
	</p>

	<div>
		<label for="code">Installationscode *</label>
		<input id="code" name="code" required autocomplete="off" />
		<p class="muted small">
			Er wird beim Start in den Logs des Containers angezeigt (<code>docker compose logs</code>).
		</p>
		{#if form?.errors?.code}<p class="error">{form.errors.code}</p>{/if}
	</div>
	<div>
		<label for="username">Benutzername *</label>
		<input id="username" name="username" required autocomplete="username" value={form?.values?.username ?? 'admin'} />
		{#if form?.errors?.username}<p class="error">{form.errors.username}</p>{/if}
	</div>
	<div class="grid">
		<div>
			<label for="password">Passwort * (mind. 12 Zeichen)</label>
			<input id="password" name="password" type="password" required minlength="12" autocomplete="new-password" />
			{#if form?.errors?.password}<p class="error">{form.errors.password}</p>{/if}
		</div>
		<div>
			<label for="confirm">Bestätigung *</label>
			<input id="confirm" name="confirm" type="password" required minlength="12" autocomplete="new-password" />
			{#if form?.errors?.confirm}<p class="error">{form.errors.confirm}</p>{/if}
		</div>
	</div>
	<div class="row"><button>Admin-Konto erstellen</button></div>
</form>

<style>
	.form {
		display: grid;
		gap: 1rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 1rem;
	}
	.small {
		font-size: 0.85rem;
		margin: 0.3rem 0 0;
	}
	code {
		background: var(--surface-2);
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
	}
</style>
