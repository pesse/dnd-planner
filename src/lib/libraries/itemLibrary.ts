/**
 * Lese-Index der Gegenstands-Bibliothek (ein Ordner je Kategorie) plus Auflösung
 * eines Charakter-/NPC-Eintrags auf einen Bibliothekseintrag.
 */
import { invoke } from '@tauri-apps/api/core';
import type { Item } from '../schemas/types';
import { OWN_SOURCE } from '../schemas/source';
import { WEAPON_MASTERIES } from '../schemas/vocabulary';
import type { EquipmentChoiceCategory } from '../schemas/startingEquipment';
import { itemKeyOf, itemSchema } from '../schemas/item';
import { castingGrantSchema } from '../schemas/casting';
import { resourceGrantSchema } from '../schemas/resource';
import { API_CATEGORY_MAP, DIR_TO_CATEGORY } from '../domain/core/itemLabels';
import { scanJsonFolder } from '../platform/createLibrary';
import { memoByKey, memoOnce } from '../platform/memo';
import { buildItemIndex, displayName, toolsOfCategory, type ItemInfo } from '../domain/items';

export const ITEMS_PATH = './vault/items';

const MAGIC_CATEGORIES = ['ring', 'rod', 'staff', 'wand', 'scroll', 'potion', 'wondrous-item', 'spellcasting-focus'];

/** Magie-Kategorien (Ring, Trank …) liefern `magic`. */
export function categoryToCoarseType(catKey: string): 'weapon' | 'armor' | 'magic' | 'gear' {
  if (catKey === 'weapon' || catKey === 'ammunition') return 'weapon';
  if (catKey === 'armor' || catKey === 'shield') return 'armor';
  if (MAGIC_CATEGORIES.includes(catKey)) return 'magic';
  return 'gear';
}

/** Einzig aus `equipment_category` — nichts anderes entscheidet den Ordner. */
export function dirOf(item: Item): string {
  const idx = item.equipment_category?.index;
  return idx ? (API_CATEGORY_MAP[idx] ?? 'other') : 'other';
}

/**
 * Rein aus `equipment_category`, damit Anzeige, Ordner und Dropdown übereinstimmen. Reine
 * Magie-Kategorien haben keine Waffen-/Rüstungswerte und laufen wie „gear".
 */
export function structuralType(item: Item): 'weapon' | 'armor' | 'gear' {
  const t = categoryToCoarseType(dirOf(item));
  return t === 'magic' ? 'gear' : t;
}

export function isMagicItem(item: Item): boolean {
  return categoryToCoarseType(dirOf(item)) === 'magic'
    || !!item.rarity || !!item.attunement || item.magic_bonus != null;
}

export function blankItem(name: string, dir: string): Item {
  const apiName = dir.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return {
    key: '',
    name,
    name_de: name,
    equipment_category: { index: dir, name: apiName },
    desc: [],
    desc_de: [],
    source: OWN_SOURCE,
    document: { key: OWN_SOURCE, gamesystem: '' },
  };
}

export function toHomebrewCopy(item: Item): Item {
  // `key`/`index` leeren: die Kopie braucht eine EIGENE Identität, der Key wird beim
  // Laden aus source+name backfilled. Das Bild des Originals behält sie über `artKey`.
  return {
    ...item, source: OWN_SOURCE, key: '', index: undefined, document: { key: OWN_SOURCE, gamesystem: '' },
    artKey: item.artKey || item.key || undefined,
  };
}

let knownDirs: string[] = [];

export async function listItemDirs(): Promise<string[]> {
  try {
    const entries = await invoke<{ name: string; is_dir: boolean }[]>('list_json_entries', { path: ITEMS_PATH });
    knownDirs = entries.filter((e) => e.is_dir).map((e) => e.name).sort();
  } catch {
    knownDirs = [];
  }
  return knownDirs;
}

/** Für Aufrufer ohne `await` (leerer Draft). */
export function loadedItemDirs(): string[] {
  return knownDirs;
}

export function invalidateItemCache(dir?: string) {
  byDir.invalidate(dir);
  index.invalidate();
}

/** Für die Stellen, an denen die Regel keine Wahl trifft („Handwerkszeug deiner Wahl"). */
export async function getToolChoices(category: '' | EquipmentChoiceCategory): Promise<ItemInfo[]> {
  const tools = await getItemsByDir('tools').catch(() => []);
  return toolsOfCategory(tools, category).sort((a, b) => displayName(a).localeCompare(displayName(b), 'de'));
}

const byDir = memoByKey(async (dir: string): Promise<ItemInfo[]> => {
  try {
    const items = await scanJsonFolder<ItemInfo>(
      `${ITEMS_PATH}/${dir}`,
      (data, { path, filename }) => ({
        name: data.name ?? filename.replace('.json', ''),
        name_de: data.name_de,
        category: data.category ?? DIR_TO_CATEGORY[dir] ?? 'other',
        rarity: data.rarity ?? '—',
        weight: typeof data.weight === 'number' ? data.weight : undefined,
        cost: itemSchema.shape.cost.safeParse(data.cost).data,
        source: typeof data.source === 'string' ? data.source : undefined,
        path,
        // Nicht `data.key`: Homebrew ohne Key wäre sonst nicht verlinkbar.
        key: itemKeyOf(data) || undefined,
        index: data.index,
        artKey: typeof data.artKey === 'string' && data.artKey ? data.artKey : undefined,
        magic: isMagicItem(data as Item),
        weapon_category: data.weapon_category,
        weapon_range: data.weapon_range,
        // Nur geschlossenes Vokabular: eine falsch gepflegte Datei liefert `undefined`
        // statt einen Fremdwert weiterzutragen.
        mastery: (WEAPON_MASTERIES as readonly string[]).includes(data.mastery) ? data.mastery : undefined,
        damage: data.damage,
        properties: data.properties,
        magic_bonus: data.magic_bonus,
        attunement: data.attunement === true,
        grantsResource: resourceGrantSchema.safeParse(data.grantsResource).data,
        grantsCasting: castingGrantSchema.safeParse(data.grantsCasting).data,
        abilityEffects: itemSchema.shape.abilityEffects.safeParse(data.abilityEffects).data,
        armorClassEffects: itemSchema.shape.armorClassEffects.safeParse(data.armorClassEffects).data,
        attackEffects: itemSchema.shape.attackEffects.safeParse(data.attackEffects).data,
        savingThrowEffects: itemSchema.shape.savingThrowEffects.safeParse(data.savingThrowEffects).data,
        defenses: itemSchema.shape.defenses.safeParse(data.defenses).data,
        resistanceChoice: itemSchema.shape.resistanceChoice.safeParse(data.resistanceChoice).data,
        optionChoice: itemSchema.shape.optionChoice.safeParse(data.optionChoice).data,
        armor_category: data.armor_category,
        slot: itemSchema.shape.slot.safeParse(data.slot).data,
        armor_class: itemSchema.shape.armor_class.safeParse(data.armor_class).data,
        str_minimum: typeof data.str_minimum === 'number' ? data.str_minimum : undefined,
        stealth_disadvantage: data.stealth_disadvantage === true,
        range: data.range,
        throw_range: data.throw_range,
      }),
      ({ path, filename }) => ({
        name: filename.replace('.json', ''),
        category: DIR_TO_CATEGORY[dir] ?? 'other',
        rarity: '—',
        magic: false,
        path,
      }),
    );
    items.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    return items;
  } catch {
    return [];
  }
});

export const getItemsByDir = byDir.get;

/**
 * Alle Gegenstände nach Ordner — die Eingabe für `buildItemIndex`. Über `listItemDirs`, nicht
 * über `DIR_TO_CATEGORY`: die Kategorientabelle führt auch Ordner, die im Vault gar nicht
 * liegen, und jeder davon kostete eine Leer-Anfrage.
 */
export async function getAllItemsByDir(): Promise<Record<string, ItemInfo[]>> {
  const dirs = await listItemDirs();
  return Object.fromEntries(await Promise.all(dirs.map(async (d) => [d, await getItemsByDir(d)] as const)));
}

const index = memoOnce(async () => buildItemIndex(await getAllItemsByDir()));

export const getItemIndex = index.get;

export interface ItemSuggestion {
  item: ItemInfo;
  dir: string;
  filename: string;
}

export function searchItems(
  loadedByDir: Record<string, ItemInfo[]>,
  query: string,
  maxResults = 10,
): ItemSuggestion[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();

  const results: ItemSuggestion[] = [];
  for (const [dir, items] of Object.entries(loadedByDir)) {
    for (const item of items) {
      if (!displayName(item).toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) continue;
      results.push({ item, dir, filename: item.path.split('/').pop() ?? '' });
    }
  }

  results.sort((a, b) => {
    const an = displayName(a.item).toLowerCase();
    const bn = displayName(b.item).toLowerCase();
    if (an.startsWith(q) !== bn.startsWith(q)) return an.startsWith(q) ? -1 : 1;
    return an.localeCompare(bn, 'de');
  });

  return results.slice(0, maxResults);
}
