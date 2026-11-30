<script lang="ts">
	let { form } = $props();
</script>

<form method="POST" action="?/login" class="card login">
	<h1>Instanz-Admin</h1>
	<p class="muted">Lokale Anmeldung, ohne Discord. Spieler und Offiziere melden sich mit Discord an.</p>
	{#if form?.error}<p class="error">{form.error}</p>{/if}
	<div>
		<label for="username">Benutzername</label>
		<input id="username" name="username" required autocomplete="username" value={form?.username ?? ''} />
	</div>
	<div>
		<label for="password">Passwort</label>
		<input id="password" name="password" type="password" required autocomplete="current-password" />
	</div>
	<button>Anmelden</button>
</form>

<style>
	.login {
		max-width: 26rem;
		margin: 3rem auto;
		display: grid;
		gap: 0.9rem;
	}
	h1 {
		margin: 0;
		font-size: 1.4rem;
	}
	p {
		margin: 0;
	}
</style>
