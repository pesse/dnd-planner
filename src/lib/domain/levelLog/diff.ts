/** Die Feldänderungen zwischen zwei Ständen eines Charakters. */
import type { Character } from '../../schemas/characterSchema';
import type { CharacterPatch } from '../../schemas/levelLog';
import { deepEqual } from '../../utils/diffHighlight';

type ListItem = Extract<CharacterPatch, { kind: 'list' }>['added'][number];

/**
 * Abgeleitet oder in `undo.ts` eigens behandelt: Klassenstufe und Subklasse sind Struktur, kein
 * Feldwert, den man beim Zurücknehmen behalten könnte.
 */
const SKIPPED = new Set(['classes', 'classLevel', 'mods', 'levelLog', '_version']);

/** Bogentexte, an die der Aufstieg Zeilen anhängt — zeilenweise übersteht das Umfeld Handänderungen. */
const LINE_FIELDS = new Set(['classFeatures', 'personal.rassenmerkmale']);

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Längste gemeinsame Teilfolge; was nicht dazugehört, ging oder kam. */
export function diffList(before: readonly unknown[], after: readonly unknown[]): { removed: ListItem[]; added: ListItem[] } {
  const lcs = Array.from({ length: before.length + 1 }, () => Array<number>(after.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i--)
    for (let j = after.length - 1; j >= 0; j--)
      lcs[i][j] = deepEqual(before[i], after[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const removed: ListItem[] = [];
  const added: ListItem[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && deepEqual(before[i], after[j])) { i++; j++; }
    else if (j >= after.length || (i < before.length && lcs[i + 1][j] >= lcs[i][j + 1])) removed.push({ index: i, value: before[i++] });
    else added.push({ index: j, value: after[j++] });
  }
  return { removed, added };
}

function collect(out: CharacterPatch[], path: string[], before: unknown, after: unknown): void {
  if (deepEqual(before, after)) return;
  if (LINE_FIELDS.has(path.join('.'))) {
    out.push({ kind: 'lines', path, ...diffList(String(before ?? '').split('\n'), String(after ?? '').split('\n')) });
  } else if (Array.isArray(after) && (before === undefined || Array.isArray(before))) {
    if (before === undefined) out.push({ kind: 'created', path });
    const list = diffList(before ?? [], after);
    if (list.removed.length || list.added.length) out.push({ kind: 'list', path, ...list });
  } else if (isRecord(after) && (before === undefined || isRecord(before))) {
    if (before === undefined) out.push({ kind: 'created', path });
    const old = before ?? {};
    for (const key of new Set([...Object.keys(old), ...Object.keys(after)])) collect(out, [...path, key], old[key], after[key]);
  } else {
    out.push({ kind: 'value', path, before, after });
  }
}

export function diffCharacter(before: Character, after: Character): CharacterPatch[] {
  const out: CharacterPatch[] = [];
  const [old, next] = [before, after] as unknown as Record<string, unknown>[];
  for (const key of new Set([...Object.keys(old), ...Object.keys(next)]))
    if (!SKIPPED.has(key)) collect(out, [key], old[key], next[key]);
  return out;
}
