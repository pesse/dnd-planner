/**
 * Orte einer Kampagne lesen, schreiben und anlegen: `<kampagne>/places/<slug>.json`. `campaignDir` ist der
 * Kampagnenordner samt Vault-Pfad (`./vault/campaigns/<kampagne>`), wie ihn die Karte kennt.
 */
import { invoke } from '@tauri-apps/api/core';
import { placeSchema, type Place } from '../schemas/place';
import { freeName, slugKeepUmlauts } from '../utils/text';

export const PLACES_SUBDIR = 'places';

export const placesDir = (campaignDir: string): string => `${campaignDir}/${PLACES_SUBDIR}`;

/** Pfad relativ zur Kampagne, wie ihn eine Markierung speichert. */
export const placeRef = (campaignDir: string, path: string): string => path.slice(campaignDir.length + 1);
export const placePath = (campaignDir: string, ref: string): string => `${campaignDir}/${ref}`;

export const newPlace = (name: string, key = '', parent = ''): Place => placeSchema.parse({ name, key, parent });

export const serializePlace = (place: Place): string => JSON.stringify(place, null, 2) + '\n';

export async function readPlace(path: string): Promise<Place> {
  return placeSchema.parse(JSON.parse(await invoke<string>('read_file_content', { path })));
}

export async function writePlace(path: string, place: Place): Promise<void> {
  await invoke('write_file_content', { path, content: serializePlace(place) });
}

export interface PlaceEntry {
  path: string;
  place: Place;
}

/** Nach Schlüssel, dann Name; unlesbare Dateien fehlen. */
export async function listPlaces(campaignDir: string): Promise<PlaceEntry[]> {
  const dir = placesDir(campaignDir);
  const files = await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[]);
  const entries = await Promise.all(
    files.map(async (file) => {
      const path = `${dir}/${file}`;
      return readPlace(path).then((place) => ({ path, place }), () => null);
    }),
  );
  return entries
    .filter((e): e is PlaceEntry => !!e)
    .sort((a, b) => comparePlaces(a.place, b.place));
}

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export function comparePlaces(a: Pick<Place, 'key' | 'name'>, b: Pick<Place, 'key' | 'name'>): number {
  if (!!a.key !== !!b.key) return a.key ? -1 : 1;
  return collator.compare(a.key, b.key) || collator.compare(a.name, b.name);
}

/** Legt einen Ort an, ohne einen gleichnamigen zu überschreiben, und liefert seinen Pfad. */
export async function createPlace(campaignDir: string, name: string, key = '', parent = ''): Promise<string> {
  const dir = placesDir(campaignDir);
  const taken = new Set((await invoke<string[]>('list_json_files', { path: dir }).catch(() => [] as string[])).map((f) => f.replace(/\.json$/, '')));
  const base = slugKeepUmlauts([key, name].filter(Boolean).join(' ')) || 'ort';
  const path = `${dir}/${freeName(base, taken)}.json`;
  await writePlace(path, newPlace(name, key, parent));
  return path;
}
