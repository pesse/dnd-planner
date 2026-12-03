/** Gegenstands-Einträge der Bibliothek und wie eine Inventarzeile oder ein Text auf sie trifft. */
import { normName } from '../utils/text';
import type { Item } from '../schemas/types';
import type { WeaponMastery } from '../schemas/vocabulary';
import type { EquipmentChoiceCategory } from '../schemas/startingEquipment';
import type { CastingGrant } from '../schemas/casting';
import type { ResourceGrant } from '../schemas/resource';
import { buildNameIndex, matchByRef, type NameIndex } from '../platform/nameIndex';

export interface ItemInfo {
  name: string;
  name_de?: string;
  category: string;
  rarity: string;
  weight?: number;
  cost?: Item['cost'];
  source?: string;
  path: string;
  /** Ziel von `inventory[].sourceKey`. */
  key?: string;
  /** Basis-Slug der Waffenart: „shortbow" trägt auch der Eidbogen (Kurzbogen). */
  index?: string;
  artKey?: string;
  magic: boolean;
  // Der Index liest die Datei ohnehin ganz; diese Facetten mitzunehmen erspart
  // Waffenbeherrschung und Angriffstabelle ein zweites Laden jeder Waffendatei.
  weapon_category?: string; // Simple | Martial
  weapon_range?: string; // Melee | Ranged
  mastery?: WeaponMastery;
  damage?: Item['damage'];
  properties?: Item['properties'];
  magic_bonus?: Item['magic_bonus'];
  attunement?: boolean;
  grantsResource?: ResourceGrant;
  grantsCasting?: CastingGrant;
  abilityEffects?: Item['abilityEffects'];
  armorClassEffects?: Item['armorClassEffects'];
  attackEffects?: Item['attackEffects'];
  savingThrowEffects?: Item['savingThrowEffects'];
  defenses?: Item['defenses'];
  resistanceChoice?: Item['resistanceChoice'];
  optionChoice?: Item['optionChoice'];
  armor_category?: Item['armor_category'];
  slot?: Item['slot'];
  armor_class?: Item['armor_class'];
  str_minimum?: number;
  stealth_disadvantage?: boolean;
  range?: Item['range'];
  throw_range?: Item['throw_range'];
}

export function displayName(item: ItemInfo): string {
  return item.name_de ?? item.name;
}

/**
 * Aus den Dateien NICHT ableitbar: `items/tools/` mischt Handwerkszeug, Instrumente, Spielsets
 * und Sonderwerkzeuge, und die „Craft:"-Zeile trifft auch Ausrüstung, die im SRD kein
 * Handwerkszeug ist. Englische Keys, Anzeige aus `name_de` — keine zweite Übersetzungstabelle.
 */
export const ARTISAN_TOOL_INDEXES = [
  'alchemists-supplies', 'brewers-supplies', 'calligraphers-supplies', 'carpenters-tools',
  'cartographers-tools', 'cobblers-tools', 'cooks-utensils', 'glassblowers-tools',
  'jewelers-tools', 'leatherworkers-tools', 'masons-tools', 'painters-supplies',
  'potters-tools', 'smiths-tools', 'tinkers-tools', 'weavers-tools', 'woodcarvers-tools',
] as const;

/**
 * Der EINE Schnitt durch `items/tools/` — Startausrüstung und Werkzeug-Übung fragen dasselbe.
 * Instrumente und Spielsets hängen am `index`-Präfix, Handwerkszeuge an `ARTISAN_TOOL_INDEXES`, und ohne
 * Kategorie („ein Werkzeug deiner Wahl") steht der ganze Ordner zur Wahl.
 */
export function toolsOfCategory<T extends { index?: string }>(
  tools: readonly T[],
  category: '' | EquipmentChoiceCategory,
): T[] {
  if (!category) return [...tools];
  return tools.filter((i) => {
    const index = i.index ?? '';
    if (category === 'instrument') return index.startsWith('musical-instrument-');
    if (category === 'gaming-set') return index.startsWith('gaming-set-');
    return (ARTISAN_TOOL_INDEXES as readonly string[]).includes(index);
  });
}

export type ItemIndex = NameIndex<ItemInfo>;

export function buildItemIndex(loadedByDir: Record<string, ItemInfo[]>): ItemIndex {
  return buildNameIndex(Object.values(loadedByDir).flat(), {
    key: (i) => i.key,
    names: (i) => [i.name_de, i.name],
    identity: (i) => i.path,
    aliases: (i) => itemNameVariants(i.name),
  });
}

/**
 * Wie andere Quellen (D&D Beyond, Altbögen) denselben Gegenstand schreiben:
 * „Weaver's Tools (1 GP)" → „Weaver's Tools", „Lantern, Bullseye" → „Bullseye Lantern",
 * „Musical Instrument, Lute" → „Lute", „Leather Armor" → „Leather".
 */
export function itemNameVariants(name: string): string[] {
  const base = name.replace(/\s*\(\d+(?:[.,]\d+)?\s*(?:CP|SP|EP|GP|PP)\)\s*$/i, '').trim();
  const out = new Set<string>([base]);
  const comma = base.match(/^([^,]+),\s*([^,]+)$/);
  if (comma) {
    out.add(`${comma[2]} ${comma[1]}`);
    if (/^(musical instrument|gaming set)$/i.test(comma[1].trim())) out.add(comma[2]);
  }
  const armor = base.match(/^(.+?)\s+Armor$/i);
  if (armor) out.add(armor[1]);
  out.delete(name);
  return [...out];
}

export const matchItem = matchByRef<ItemInfo>;

/**
 * Der Anzeigename, wenn der Text eine WAFFE der Bibliothek nennt — sonst `undefined`: dann ist
 * er Prosa („Kriegswaffen mit Finesse") und wirkt nicht. Die EINE Grenze zwischen
 * `individualWeapons` und dem Freitext daneben; Mehrdeutige bleiben liegen wie beim Inventar.
 */
export function matchWeaponName(index: ItemIndex, text: string): string | undefined {
  const name = normName(text);
  if (!name || index.ambiguous.has(name)) return undefined;
  const hit = index.byName.get(name);
  return hit?.key && hit.category === 'weapon' ? displayName(hit) : undefined;
}
