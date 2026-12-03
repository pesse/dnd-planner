/** Lese-Index der Spezies-Bibliothek (flach). */
import { createFullIndex, createLibrary } from '../platform/createLibrary';
import { speciesSchema, migrateSpeciesLegacy, type Species } from '../schemas/species';

export const SPECIES_PATH = './vault/species';

export interface SpeciesInfo {
  name: string;
  nameDe?: string;
  path: string;
  /** Bibliotheks-Key der Spezies, z.B. "srd-2024_dwarf" oder "homebrew-sam_…". */
  key?: string;
}

export function speciesDisplayName(info: SpeciesInfo): string {
  return info.nameDe ?? info.name;
}

const library = createLibrary<SpeciesInfo>({
  path: SPECIES_PATH,
  key: (s) => s.key,
});

const full = createFullIndex(SPECIES_PATH, (data) => speciesSchema.safeParse(migrateSpeciesLegacy(data)).data ?? null);

export const getAllSpecies = full.get;

export const getSpeciesList = library.list;
export const searchSpecies = library.search;
export const searchSpeciesDrafts = library.searchWithParser;

export function invalidateSpeciesCache(): void {
  library.invalidate();
  full.invalidate();
}

/** Die volle Spezies (inkl. Traits) per Key; null = nicht lokal vorhanden/unparsebar. */
export const getSpeciesByKey = async (key: string): Promise<Species | null> => (await full.get()).get(key) ?? null;
