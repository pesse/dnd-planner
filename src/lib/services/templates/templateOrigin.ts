/**
 * Herkunftsvermerk einer Kampagne: welche ihrer Dateien aus welcher Pack-Fassung stammen. Daraus
 * folgt beim Pack-Update, was still nachgezogen werden darf und was die Spielleitung geändert hat.
 */
import { invoke } from '@tauri-apps/api/core';

/** Ein Pack-Ordner und wohin er in der Kampagne kopiert wird ('' = ihre Wurzel). */
export interface TemplateSource {
  from: string;
  to: string;
}

export type Hashes = Record<string, string>;

/** Bekommt beim Anlegen die Charaktere eingetragen und gehört damit immer der Kampagne. */
const OWN_FILES = new Set(['campaign.md', 'progress.json', 'template.json']);

export const fileHashes = (dir: string): Promise<Hashes> => invoke<Hashes>('file_hashes', { path: dir }).catch(() => ({}));

export interface PackFile {
  path: string;
  hash: string;
}

/** Pfad in der Kampagne → Pack-Datei; spätere Quellen gewinnen. */
export async function packFiles(sources: TemplateSource[]): Promise<Record<string, PackFile>> {
  const out: Record<string, PackFile> = {};
  for (const { from, to } of sources) {
    for (const [rel, hash] of Object.entries(await fileHashes(from))) {
      const target = to ? `${to}/${rel}` : rel;
      if (!to && OWN_FILES.has(rel)) continue;
      out[target] = { path: `${from}/${rel}`, hash };
    }
  }
  return out;
}

export const packHashes = (files: Record<string, PackFile>): Hashes =>
  Object.fromEntries(Object.entries(files).map(([rel, f]) => [rel, f.hash]));

/** Vermerkt jede Pack-Datei, die in der Kampagne byte-gleich liegt und noch keine Herkunft hat. */
export function adoptMatching(origin: Hashes, pack: Hashes, campaign: Hashes): Hashes {
  const next = { ...origin };
  for (const [rel, hash] of Object.entries(pack)) if (!(rel in next) && campaign[rel] === hash) next[rel] = hash;
  return next;
}

export interface SyncPlan {
  /** Neu im Pack, in der Kampagne noch nicht da. */
  add: string[];
  /** Vom Pack geändert, in der Kampagne unberührt. */
  update: string[];
  /** Vom Pack und von der Spielleitung geändert. */
  conflicts: string[];
  /** Vom Pack geändert, in der Kampagne gelöscht. */
  discarded: string[];
  /** Aus dem Pack entfernt und in der Kampagne unberührt: kommt weg. Geänderte bleiben als eigene Dateien. */
  retired: string[];
  /** Herkunft nach dem Nachziehen von `add` und `update`; Konflikte behalten ihren alten Stand. */
  origin: Hashes;
}

/**
 * Ohne Vermerk (Kampagne von vor dem Herkunftsvermerk) zählt jede abweichende Datei als
 * Konflikt: ob sie unberührt ist, lässt sich nicht mehr feststellen.
 */
export function planSync(origin: Hashes, pack: Hashes, campaign: Hashes): SyncPlan {
  const plan: SyncPlan = { add: [], update: [], conflicts: [], discarded: [], retired: [], origin: {} };
  for (const [rel, o] of Object.entries(origin)) {
    if (!(rel in pack) && campaign[rel] === o) plan.retired.push(rel);
  }
  for (const [rel, p] of Object.entries(pack)) {
    const o = origin[rel];
    const c = campaign[rel];
    if (c === p || o === p) {
      plan.origin[rel] = c === p ? p : o;
      continue;
    }
    if (c === undefined) {
      if (o === undefined) plan.add.push(rel);
      else plan.discarded.push(rel);
      plan.origin[rel] = p;
    } else if (c === o) {
      plan.update.push(rel);
      plan.origin[rel] = p;
    } else {
      plan.conflicts.push(rel);
      if (o !== undefined) plan.origin[rel] = o;
    }
  }
  return plan;
}

export type OriginStatus = 'untouched' | 'changed' | 'discarded';

/** Stand jeder Datei mit Herkunft; Dateien ohne Vermerk hat die Kampagne selbst angelegt. */
export function originStatus(origin: Hashes, campaign: Hashes): Record<string, OriginStatus> {
  return Object.fromEntries(
    Object.entries(origin).map(([rel, o]) => [rel, campaign[rel] === undefined ? 'discarded' : campaign[rel] === o ? 'untouched' : 'changed']),
  );
}

export async function copyPackFile(from: string, to: string): Promise<void> {
  await invoke('write_file_base64', { path: to, data: await invoke<string>('read_file_base64', { path: from }) });
}
