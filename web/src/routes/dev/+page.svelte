<script lang="ts">
	// Índice de las galerías de variantes de UI (solo en desarrollo). Receta: docs/recetas/variantes-ui.md.
	const AREAS = [
		{ href: '/dev/filtros', name: 'Filtros', what: 'Panel de filtros del catálogo (FiltersPanel)' },
		{ href: '/dev/generos', name: 'Géneros', what: 'Hoja de géneros (GenrePicker)' },
		{ href: '/dev/cinta', name: 'Cinta', what: 'Cinta de años "Estrenos desde" (Since)' },
		{ href: '/dev/botones', name: 'Botones', what: 'Botón ícono redondo (.nu-round): cerrar, volver, flechas' }
	];
</script>

<main id="dev-index" class="index">
	<h1>Variantes de UI</h1>
	<ul>
		{#each AREAS as a (a.href)}
			<li><a id="dev-area-{a.name.toLowerCase()}" href={a.href}><b>{a.name}</b> · {a.what}</a></li>
		{/each}
	</ul>
</main>

<style>
	.index { padding: 24px 16px; }
	h1 { margin: 0 0 16px; font-size: 18px; }
	ul { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
	a { color: var(--muted); text-decoration: none; }
	a b { color: var(--text); }
	@media (hover: hover) { a:hover b { color: var(--amber); } }
</style>
