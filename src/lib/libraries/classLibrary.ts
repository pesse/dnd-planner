/** Lese-Index der Klassen-Bibliothek (flach) plus Subklassen-Baum. */
import { createLibrary, scanJsonFolder } from '../platform/createLibrary';
import { memoOnce } from '../platform/memo';
import { classProgressionSchema, migrateClassLegacy, type ClassProgression } from '../schemas/classProgression';
import type { RejectedClass } from '../domain/rulesContext';

export const CLASSES_PATH = './vault/classes';

export interface ClassInfo {
  name: string;
  nameDe?: string;
  path: string;
  /** Open5e-v2-Key der Klasse (z.B. "srd-2024_champion"). */
  key?: string;
  /** v2-Key der Basisklasse, falls dies eine Subklasse ist. */
  subclassOf?: string;
}

/** Eine Basisklasse mit ihren (nach Namen sortierten) Subklassen. */
export interface ClassNode extends ClassInfo {
  subclasses: ClassInfo[];
}

export function classDisplayName(info: ClassInfo): string {
  return info.nameDe ?? info.name;
}

const library = createLibrary<ClassInfo>({
  path: CLASSES_PATH,
  key: (c) => c.key,
  // Eigener `read` statt Standard: `subclassOf` ist ClassInfos Erweiterung der Basisform.
  read: (data, { path, filename }) => ({
    name: data.name ?? filename.replace('.json', ''),
    nameDe: data.nameDe,
    path,
    key: data.key,
    subclassOf: data.subclassOf,
  }),
});

/**
 * Über den Migrator parsen — Altbestand trägt `savingThrows` noch in deutschen
 * App-Schlüsseln am Klassenkopf statt englisch im `proficiencyGrant`.
 */
type Parsed = { ok: [string, ClassProgression] } | { rejected: RejectedClass } | null;

const full = memoOnce(async () => {
  const rows = await scanJsonFolder<Parsed>(
    CLASSES_PATH,
    (data, { path, filename }) => {
      const key = typeof data.key === 'string' ? data.key : '';
      if (!key) return null;
      const parsed = classProgressionSchema.safeParse(migrateClassLegacy(data));
      if (parsed.success) return { ok: [key, parsed.data] };
      const reason = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.') || '(Datei)'}: ${i.message}`).join('; ');
      const name = typeof data.nameDe === 'string' ? data.nameDe : typeof data.name === 'string' ? data.name : filename;
      const subclassOf = typeof data.subclassOf === 'string' ? data.subclassOf : undefined;
      return { rejected: { key, name, subclassOf, path, reason } };
    },
    () => null,
  ).catch(() => []);
  return {
    progressions: new Map(rows.flatMap((r) => (r && 'ok' in r ? [r.ok] : []))) as ReadonlyMap<string, ClassProgression>,
    rejected: rows.flatMap((r) => (r && 'rejected' in r ? [r.rejected] : [])) as readonly RejectedClass[],
  };
});

export const getClasses = library.list;
export const searchClasses = library.search;
export const searchClassDrafts = library.searchWithParser;
export const getAllProgressions = async (): Promise<ReadonlyMap<string, ClassProgression>> => (await full.get()).progressions;
export const getRejectedClasses = async (): Promise<readonly RejectedClass[]> => (await full.get()).rejected;

export function invalidateClassCache(): void {
  library.invalidate();
  full.invalidate();
}

/** Fehlt die Klasse in der Bibliothek, degradiert der Aufrufer auf `null` (isHomebrew → die KI fragt ab). */
export async function getProgressionByKey(key: string): Promise<ClassProgression | null> {
  if (!key) return null;
  return (await full.get()).progressions.get(key) ?? null;
}

/**
 * Zweistufige Hierarchie über `subclassOf` ↔ `key`. Eine Subklasse ohne vorhandene
 * Basisklasse (fremder Parent, Bibliothek nicht installiert) wird eigenständiger
 * Top-Level-Eintrag, damit nichts aus der Ansicht verschwindet.
 */
export async function getClassTree(): Promise<ClassNode[]> {
  const infos = await getClasses();
  const byKey = new Map<string, ClassNode>();
  const roots: ClassNode[] = [];
  const orphans: ClassInfo[] = [];

  for (const info of infos) {
    if (info.subclassOf) continue;
    const node: ClassNode = { ...info, subclasses: [] };
    roots.push(node);
    if (info.key) byKey.set(info.key, node);
  }

  for (const info of infos) {
    if (!info.subclassOf) continue;
    const parent = byKey.get(info.subclassOf);
    if (parent) parent.subclasses.push(info);
    else orphans.push(info);
  }

  const byName = (a: ClassInfo, b: ClassInfo) =>
    classDisplayName(a).localeCompare(classDisplayName(b), 'de');
  for (const node of roots) node.subclasses.sort(byName);
  for (const o of orphans) roots.push({ ...o, subclasses: [] });
  roots.sort(byName);
  return roots;
}
