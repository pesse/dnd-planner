/** Was einmalig beim App-Start läuft; zurück kommt der Teardown der Fehlerlauscher. */
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { invalidateVault } from '../stores/campaign';
import { invalidateLibraryCaches } from '../stores/libraryCaches';
import { confirmAction } from '../platform/confirmDialog';
import { pushError } from '../platform/toasts';
import { checkLibrariesOnStartup } from '../stores/libraries';
import { checkForUpdate } from '../stores/update';
import { legacyCharacterDirs, migrateCharacterUids } from '../services/migrateCharacterUids';
import { getRulesIndex } from '../services/rulesReference';
import { onIdle, prefetchLibraries } from '../services/prefetchLibraries';
import { appLog, captureConsole } from '../platform/appLog';
import { announceFixedImageMarks } from '../stores/imageMarks';

async function maybeMigrateLegacyVault(): Promise<void> {
  try {
    const legacy = await invoke<{ path: string; files: number; target: string } | null>(
      'find_legacy_vault',
    );
    if (!legacy) return;

    const ok = await confirmAction({
      title: 'Alte Vault-Daten gefunden',
      message:
        `In einem früheren Installationsverzeichnis wurden ${legacy.files} Datei(en) gefunden:\n` +
        `${legacy.path}\n\n` +
        `In den aktuellen Vault übernehmen? Die Originaldaten bleiben als Backup erhalten.`,
      confirmLabel: 'Übernehmen',
    });
    if (!ok) return;

    const res = await invoke<{ copied: number; skipped: number }>('migrate_legacy_vault', {
      source: legacy.path,
    });
    invalidateLibraryCaches();

    await confirmAction({
      title: 'Migration abgeschlossen',
      message:
        `${res.copied} Datei(en) übernommen` +
        (res.skipped ? `, ${res.skipped} bereits vorhanden und übersprungen` : '') +
        '.',
      confirmLabel: 'OK',
    });
  } catch (e) {
    pushError(`Vault-Migration fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
  }
}

async function maybeMigrateCharacterUids(): Promise<void> {
  try {
    const legacy = await legacyCharacterDirs();
    if (legacy.length === 0) return;

    const ok = await confirmAction({
      title: 'Charakterordner umstellen',
      message:
        `${legacy.length} Charakterordner sind noch nach dem Charakternamen benannt. Dadurch ` +
        `überschreiben sich gleichnamige Charaktere und eine Namensänderung passt nicht ` +
        `zum Ordner.\n\n` +
        `Auf feste IDs umstellen? Verweise in Kampagnen und Sitzungen werden mitgezogen.`,
      confirmLabel: 'Umstellen',
    });
    if (!ok) return;

    const res = await migrateCharacterUids();
    invalidateVault();

    if (res.failed.length) pushError(`Nicht umgestellt:\n${res.failed.join('\n')}`);
    await confirmAction({
      title: 'Umstellung abgeschlossen',
      message:
        `${res.renamed} Charakter(e) umgestellt` +
        (res.filesUpdated ? `, ${res.filesUpdated} Datei(en) mit Verweisen aktualisiert` : '') +
        '.',
      confirmLabel: 'OK',
    });
  } catch (e) {
    pushError(`Umstellung der Charakterordner fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
  }
}

/**
 * Beim Abbruch eines Stream-Requests räumt das Tauri-HTTP-Plugin die Body-Ressource
 * doppelt ab; die zweite Rejection landet als unhandled. Solche Teardown-Rennen dürfen
 * keinen Toast erzeugen, echte Fehler schon.
 */
const isBenignAbortNoise = (msg: string): boolean =>
  msg === 'Request cancelled' || /the resource id \d+ is invalid/i.test(msg);

export function runStartupTasks(): () => void {
  // Vor allem anderen: was danach schiefgeht, soll schon im Logfile landen.
  captureConsole();

  // Alles hier `void`: der Cleanup-Return wird synchron erwartet und darf nicht warten.
  void Promise.all([getVersion(), invoke<string>('get_current_dir')]).then(([version, cwd]) =>
    appLog('info', `DnD Planner ${version} gestartet, CWD ${cwd}`),
  );
  // Reihenfolge zählt: die Legacy-Migration kann selbst noch namensbenannte Ordner einspielen.
  void maybeMigrateLegacyVault().then(maybeMigrateCharacterUids);
  void checkForUpdate();

  // Installiert offene Bibliotheken gleich mit, damit eine frische Installation ohne
  // Zugangscode brauchbar ist. Updates nie ungefragt — dafür Badge und Hinweis.
  void checkLibrariesOnStartup();

  // Bibliotheken und Regel-Suchindex im Leerlauf vorwärmen. Nicht per `setTimeout(0)`: der
  // Index über 810 Regel-Chunks lief genau dann, wenn die Oberfläche bedienbar werden soll.
  prefetchLibraries();
  onIdle(() => void getRulesIndex());
  // Bilder kommen auch ohne Bibliotheks-Update neu in den Vault, etwa beim Entwickeln.
  onIdle(() => void announceFixedImageMarks());

  // Der Toast zeigt nur die Meldung; ohne Stack im Log ist ein Fehler aus dem Feld nicht zu orten.
  const logStack = (err: unknown) => { if (err instanceof Error && err.stack) appLog('error', err.stack); };
  function onError(e: ErrorEvent) {
    logStack(e.error);
    pushError(e.message || String(e));
  }
  function onUnhandled(e: PromiseRejectionEvent) {
    const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
    if (isBenignAbortNoise(msg)) {
      e.preventDefault();
      return;
    }
    logStack(e.reason);
    pushError(msg);
  }

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onUnhandled);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onUnhandled);
  };
}
