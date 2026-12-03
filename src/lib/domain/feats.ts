/** Talent-Einträge der Bibliothek und wie eine Charakter-Referenz auf sie trifft. */
import { normName } from '../utils/text';
import type { FeatCategory } from '../schemas/vocabulary';
import type { DeclarationFields } from './declaredFeature';

export interface FeatEntry extends DeclarationFields {
  name: string;
  nameDe?: string;
  desc?: string;
  descDe?: string;
  /** Fehlt bei inline erzeugten Talenten. */
  prerequisite?: string;
  prerequisiteDe?: string;
  category?: FeatCategory;
  repeatable?: boolean;
  sourceKey?: string;
  librarySource?: string;
  /** Bei inline erzeugten Talenten leer. */
  path?: string;
}

export function featDisplayName(f: FeatEntry): string {
  return f.nameDe ?? f.name;
}

export function featDesc(f: FeatEntry): string {
  return f.descDe || f.desc || '';
}

export function featPrereq(f: FeatEntry): string {
  return f.prerequisiteDe || f.prerequisite || '';
}

/**
 * Bibliotheks-Treffer für eine Charakter-Referenz: `sourceKey` zuerst, Name (DE oder EN)
 * als Fallback für Altdaten ohne Key. Einzige Stelle dieser Regel — `resolveFeatLinks`
 * und der Talent-Picker im Charakter-Editor müssen dasselbe „verlinkt" verstehen.
 */
export function matchFeatEntry(
  library: FeatEntry[],
  ref: { sourceKey?: string; name?: string },
): FeatEntry | undefined {
  const key = ref.sourceKey?.trim();
  const nm = normName(ref.name);
  return library.find(
    (f) => (!!key && f.sourceKey === key)
      || (!!nm && (normName(featDisplayName(f)) === nm || normName(f.name) === nm)),
  );
}
