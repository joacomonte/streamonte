// Autoactualización desde GitHub Releases (tauri-plugin-updater, como monti-git). Al arrancar y cada 6 h se
// pregunta si hay versión nueva; si la hay, un diálogo (`UpdateDialog`) con las notas de la versión, "Más tarde" y
// "Actualizar y reiniciar". Nada se instala sin que el usuario lo pida.
import { t } from './i18n.ts';
import { showUpdateDialog } from './mount-updating.svelte.ts';
import { releaseNotes } from './update-notes.ts';

const RECHECK_MS = 6 * 60 * 60 * 1000;

async function checkForUpdate(): Promise<void> {
  const { updater, process } = window.__TAURI__;
  // Ya hay un aviso abierto (de una vuelta anterior): no se apila otro.
  if (document.getElementById('update-dialog')) return;
  // Sin red, sin release todavía o en desarrollo: se sigue sin aviso.
  const update = await updater.check({ timeout: 4000 }).catch((e) => { console.warn('update check failed:', e); return null; });
  if (!update) return;
  const downloading = t('Bajando la versión {version}…', { version: update.version });
  const dlg = showUpdateDialog({
    version: update.version,
    current: update.currentVersion,
    notes: releaseNotes(update.body),
    actionLabel: t('Actualizar y reiniciar'),
    onaction: async () => {
      dlg.setAction(t('Actualizando…'), true);
      dlg.setProgress({ detail: downloading, value: null });
      let total = 0, got = 0;
      try {
        await update.downloadAndInstall((ev) => {
          if (ev.event === 'Started') total = ev.data.contentLength ?? 0;
          else if (ev.event === 'Progress') { got += ev.data.chunkLength; if (total) dlg.setProgress({ detail: downloading, value: got / total }); }
          else dlg.setProgress({ detail: t('Instalando…'), value: null });
        });
        dlg.setProgress({ detail: t('Reiniciando…'), value: null });
        await process.relaunch();
      } catch (e) {
        console.warn('update install failed:', e);
        dlg.setProgress(null);
        dlg.setAction(t('Falló, reintentar'), false);
      }
    },
  });
}

/** Chequea al iniciar y cada 6 h (lo llama `initApp`). */
export function startUpdater(): void {
  void checkForUpdate();
  setInterval(() => void checkForUpdate(), RECHECK_MS);
}
