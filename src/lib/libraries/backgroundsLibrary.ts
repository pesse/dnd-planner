/** Lese-Index der Hintergrund-Bibliothek (flach). */
import { createFullIndex, createLibrary } from '../platform/createLibrary';
import { parseBackground } from '../schemas/schemaValidation';
import type { Background } from '../schemas/background';

export const BACKGROUNDS_PATH = './vault/backgrounds';

export interface BackgroundInfo {
  name: string;
  nameDe?: string;
  path: string;
  /** Bibliotheks-Key des Hintergrunds, z.B. "srd-2024_soldier" oder "phb-2024_…". */
  key?: string;
}

export function backgroundDisplayName(info: BackgroundInfo): string {
  return info.nameDe ?? info.name;
}

const library = createLibrary<BackgroundInfo>({
  path: BACKGROUNDS_PATH,
  key: (b) => b.key,
});

const full = createFullIndex(BACKGROUNDS_PATH, (data) => {
  const r = parseBackground(data);
  return r.ok ? r.data : null;
});

export const getAllBackgrounds = full.get;

export const getBackgroundsList = library.list;
export const searchBackgrounds = library.search;
export const searchBackgroundDrafts = library.searchWithParser;

export function invalidateBackgroundsCache(): void {
  library.invalidate();
  full.invalidate();
}

/** Der volle Hintergrund (inkl. Vorteile) per Key; null = nicht lokal vorhanden/unparsebar. */
export const getBackgroundByKey = async (key: string): Promise<Background | null> =>
  (await full.get()).get(key) ?? null;
