// Diálogo de versión nueva del desktop (`components/UpdateDialog.svelte`), para `updater.ts`: muestra las notas, y al tocar
// "Actualizar y reiniciar" el progreso de la descarga adentro del mismo diálogo.
import { mount, unmount } from 'svelte';
import UpdateDialog from './components/UpdateDialog.svelte';

export interface UpdateDialogHandle {
	/** Texto del botón y si queda bloqueado (mientras baja la versión no se puede cerrar). */
	setAction(actionLabel: string, busy: boolean): void;
	/** Progreso adentro del diálogo: `value` 0–1 o null sin tamaño; `null` lo oculta. */
	setProgress(progress: { detail: string; value: number | null } | null): void;
}

export function showUpdateDialog(p: { version: string; current?: string; notes: string[]; actionLabel: string; onaction: () => void }): UpdateDialogHandle {
	const props = $state({
		...p,
		busy: false,
		progress: null as { detail: string; value: number | null } | null,
		// Más tarde / Esc / fondo: se desmonta; el próximo chequeo (6 h) lo vuelve a mostrar.
		onlater: () => void unmount(inst),
	});
	const inst = mount(UpdateDialog, { target: document.body, props });
	return {
		setAction: (actionLabel, busy) => Object.assign(props, { actionLabel, busy }),
		setProgress: (progress) => (props.progress = progress),
	};
}
