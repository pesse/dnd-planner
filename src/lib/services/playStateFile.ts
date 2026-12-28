/**
 * Schreibt den Spielstand in die Charakterdatei: nur die geänderten Felder, in den rohen Inhalt.
 * Ein ausstehendes Charakter-Upgrade und offene Änderungen im Editor bleiben so außen vor.
 */
import { invoke } from '@tauri-apps/api/core';
import type { PlayPatch } from '../domain/derived/playState';
import { pushError } from '../platform/toasts';

const DELAY_MS = 400;

const waiting = new Map<string, PlayPatch>();
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> = Promise.resolve();

export function savePlayState(path: string, patch: PlayPatch): void {
  waiting.set(path, { ...waiting.get(path), ...patch });
  clearTimeout(timer);
  timer = setTimeout(() => void flushPlayState(), DELAY_MS);
}

/** Vor jedem anderen Zugriff auf die Datei abwarten, sonst überschreibt einer den anderen. */
export function flushPlayState(): Promise<void> {
  clearTimeout(timer);
  running = running.then(writeWaiting);
  return running;
}

async function writeWaiting(): Promise<void> {
  for (const [path, patch] of [...waiting]) {
    waiting.delete(path);
    try {
      const raw = JSON.parse(await invoke<string>('read_file_content', { path }));
      await invoke('write_file_content', { path, content: JSON.stringify({ ...raw, ...patch }, null, 2) });
    } catch (e) {
      // Bleibt liegen: der nächste Klick versucht es mit.
      waiting.set(path, { ...patch, ...waiting.get(path) });
      pushError(`Spielstand konnte nicht gespeichert werden: ${e instanceof Error ? e.message : e}`);
    }
  }
}
