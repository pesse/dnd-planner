/**
 * Lese-Index der Talent-Bibliothek. Geschrieben wird ausschließlich über den
 * Talent-Karten-Editor — ein Charakter kann nur auf vorhandene Talente verlinken.
 */
import { createLibrary } from '../platform/createLibrary';
import { FEAT_CATEGORIES, type FeatCategory } from '../schemas/vocabulary';
import { migrateFeatLegacy } from '../schemas/feat';
import { parseDeclaration } from '../domain/declaredFeature';
import { featDisplayName, type FeatEntry } from '../domain/feats';

export const FEATS_PATH = './vault/feats';

export { FEAT_CATEGORY_DE } from '../schemas/vocabulary';

const library = createLibrary<FeatEntry & { path: string }>({
  path: FEATS_PATH,
  displayName: featDisplayName,
  maxResults: 8,
  read: (raw, { path, filename }) => {
    // Dieser Pfad parst feldweise, das Schema-Gate läuft hier nicht — der Fold muss sein.
    const data = migrateFeatLegacy(raw) as Record<string, any>;
    return {
      name: data.name ?? filename.replace('.json', ''),
      nameDe: data.nameDe,
      desc: data.desc,
      descDe: data.descDe,
      prerequisite: data.prerequisite,
      prerequisiteDe: data.prerequisiteDe,
      repeatable: data.repeatable === true,
      category: (FEAT_CATEGORIES as readonly string[]).includes(data.category)
        ? (data.category as FeatCategory)
        : undefined,
      // Bibliotheks-Talente führen ihre Identität als `key`; inline gespeicherte als `sourceKey`.
      sourceKey: data.sourceKey ?? data.key,
      librarySource: data.source,
      ...parseDeclaration(data),
      path,
    };
  },
});

export const getFeats = library.list;
export const invalidateFeatsCache = library.invalidate;
export const searchFeats = library.search as (
  library: FeatEntry[],
  query: string,
  maxResults?: number,
) => FeatEntry[];
