<!-- Aviso de versión nueva de la web: barra fija abajo con un botón de acción (el desktop usa `ui/src/components/UpdateDialog.svelte`). -->
<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		text: string;
		actionLabel: string;
		onaction: () => void;
	}
	let { text, actionLabel, onaction }: Props = $props();
</script>

<div id="update-bar" class="update" role="status">
	<span class="text">{text}</span>
	<button id="update-now" type="button" class="update-btn" onclick={onaction}><Icon name="download" size={16} />{actionLabel}</button>
</div>

<style>
	.update {
		position: fixed;
		bottom: calc(12px + var(--safe-bottom));
		left: 12px;
		right: 12px;
		z-index: 60;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		max-width: 520px;
		margin: 0 auto;
		padding: 8px 8px 8px 16px;
		border-radius: var(--r-card);
		background: var(--raised);
		box-shadow: 0 8px 28px var(--shadow-lg);
		font-size: 14.5px;
		font-weight: 600;
		animation: update-in 0.4s var(--out);
	}
	.text { flex: 1; min-width: 0; }
	.update-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px; border: 0; border-radius: var(--r-md); background: var(--accent); color: var(--accent-text); font-size: 14px; font-weight: 700; }
	.update-btn:active { transform: scale(0.97); }
	@keyframes update-in { from { transform: translateY(24px); opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .update { animation: none; } }
</style>
