/** Feldänderungen zurücknehmen, ohne spätere Änderungen am selben Charakter zu verlieren. */
import type { CharacterPatch } from '../../schemas/levelLog';
import { deepEqual } from '../../utils/diffHighlight';
import { isRecord } from './diff';

type ValuePatch = Extract<CharacterPatch, { kind: 'value' }>;
type ListPatch = Extract<CharacterPatch, { kind: 'list' | 'lines' }>;

/** `subtract` nimmt nur den Zuwachs des Aufstiegs heraus und gibt es nur bei Zahlen. */
export type Resolution = 'keep' | 'before' | 'subtract';

/** Ein Feld, das seit dem Aufstieg noch einmal geändert wurde. */
export interface UndoConflict {
  /** Schlüssel in `resolutions`. */
  id: string;
  path: string[];
  current: unknown;
  before: unknown;
  /** Ergebnis von `subtract`; fehlt, wo es das nicht gibt. */
  subtracted?: number | string;
  resolution: Resolution;
}

/** Ein Zugang des Aufstiegs, der nicht mehr dasteht — vermutlich ersetzt, der Ersatz bleibt. */
export interface MissingItem {
  path: string[];
  value: unknown;
}

export interface RevertReport {
  conflicts: UndoConflict[];
  missing: MissingItem[];
}

type Bag = Record<string, unknown>;

function parentOf(root: Bag, path: string[], create: boolean): Bag | null {
  let at = root;
  for (const key of path.slice(0, -1)) {
    if (!isRecord(at[key])) {
      if (!create) return null;
      at[key] = {};
    }
    at = at[key] as Bag;
  }
  return at;
}

const read = (root: Bag, path: string[]): unknown => parentOf(root, path, false)?.[path.at(-1)!];

function write(root: Bag, path: string[], value: unknown): void {
  const parent = parentOf(root, path, value !== undefined);
  if (!parent) return;
  if (value === undefined) delete parent[path.at(-1)!];
  else parent[path.at(-1)!] = value;
}

/** Auch Altwerte wie `hpMax` sind Zahlen, nur als Text. */
function asInt(v: unknown): number | null {
  if (typeof v === 'number') return v;
  return typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : null;
}

function subtracted(p: ValuePatch, current: unknown): number | string | undefined {
  const [now, before, after] = [current, p.before, p.after].map(asInt);
  if (now === null || before === null || after === null) return undefined;
  const value = now - (after - before);
  return typeof current === 'string' ? String(value) : value;
}

function revertValue(root: Bag, p: ValuePatch, resolutions: Record<string, Resolution>, report: RevertReport): void {
  const current = read(root, p.path);
  if (deepEqual(current, p.before)) return;
  if (deepEqual(current, p.after)) { write(root, p.path, p.before); return; }

  const id = p.path.join('.');
  const less = subtracted(p, current);
  const resolution = resolutions[id] ?? (less === undefined ? 'keep' : 'subtract');
  report.conflicts.push({ id, path: p.path, current, before: p.before, subtracted: less, resolution });
  if (resolution === 'before') write(root, p.path, p.before);
  else if (resolution === 'subtract' && less !== undefined) write(root, p.path, less);
}

/**
 * Ein Ledger-Eintrag bleibt derselbe, auch wenn seine Antwort inzwischen geändert wurde — am
 * ganzen Wert erkannt bliebe die geänderte Wahl ohne ihr Merkmal zurück.
 */
function identityOf(path: string[], value: unknown): string | null {
  if (path.join('.') !== 'features' || !isRecord(value)) return null;
  return JSON.stringify([value.sourceKey, value.gainedAt, value.choiceId, !!String(value.choice ?? '').trim()]);
}

function findAdded(list: readonly unknown[], path: string[], item: { index: number; value: unknown }): number {
  if (deepEqual(list[item.index], item.value)) return item.index;
  const exact = list.findLastIndex((v) => deepEqual(v, item.value));
  if (exact >= 0) return exact;
  const id = identityOf(path, item.value);
  return id === null ? -1 : list.findLastIndex((v) => identityOf(path, v) === id);
}

function revertList(root: Bag, p: ListPatch, report: RevertReport): void {
  const current = read(root, p.path);
  const isText = p.kind === 'lines';
  const list: unknown[] = isText ? String(current ?? '').split('\n') : Array.isArray(current) ? [...current] : [];

  // Von hinten, damit die gemerkten Stellen der übrigen Zugänge gültig bleiben.
  for (const item of [...p.added].reverse()) {
    const at = findAdded(list, p.path, item);
    if (at >= 0) list.splice(at, 1);
    else if (item.value !== '') report.missing.push({ path: p.path, value: item.value });
  }
  for (const { index, value } of p.removed) {
    // Textlisten sind Mengen: von Hand Zurückgeholtes stünde sonst doppelt da.
    if (!isText && typeof value === 'string' && list.includes(value)) continue;
    list.splice(Math.min(index, list.length), 0, value);
  }

  if (isText) write(root, p.path, list.join('\n'));
  else if (current !== undefined || list.length) write(root, p.path, list);
}

const isHollow = (v: unknown): boolean =>
  Array.isArray(v) ? v.length === 0 : isRecord(v) && Object.values(v).every(isHollow);

/** MUTIERT `root`. */
export function revertPatches(
  root: Record<string, unknown>,
  patches: readonly CharacterPatch[],
  resolutions: Record<string, Resolution> = {},
): RevertReport {
  const report: RevertReport = { conflicts: [], missing: [] };
  // Rückwärts: ein angelegter Behälter steht vor seinem Inhalt und darf erst leer verschwinden.
  for (const p of [...patches].reverse()) {
    if (p.kind === 'value') revertValue(root, p, resolutions, report);
    else if (p.kind === 'created') { if (isHollow(read(root, p.path))) write(root, p.path, undefined); }
    else revertList(root, p, report);
  }
  report.conflicts.reverse();
  report.missing.reverse();
  return report;
}
