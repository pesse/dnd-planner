/**
 * Das EINE Attributs-Vokabular: der Schlüsselsatz ist zugleich die kleingeschriebene
 * SRD-Abkürzung (Bibliothek, Monster, NPC, Zauber, Charakter). Deutsch steht nur in den
 * Anzeigelabels hier (`ABILITY_ABBR_DE`, `ABILITY_LABEL`).
 */
import { z } from 'zod';
import { sign } from '$lib/utils/num';

export const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type AbilityKey = (typeof ABILITY_KEYS)[number];

export type AbilityScores = Record<AbilityKey, number>;

export const ABILITY_NAMES = [
  'Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma',
] as const;
export type AbilityName = (typeof ABILITY_NAMES)[number];

export const ABILITY_ABBR: Record<AbilityKey, string> = {
  str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA',
};

export const ABILITY_ABBR_DE: Record<AbilityKey, string> = {
  str: 'STÄ', dex: 'GES', con: 'KON', int: 'INT', wis: 'WEI', cha: 'CHA',
};

export const ABILITY_LABEL: Record<AbilityKey, string> = {
  str: 'Stärke', dex: 'Geschicklichkeit', con: 'Konstitution',
  int: 'Intelligenz', wis: 'Weisheit', cha: 'Charisma',
};

/**
 * Dasselbe Label, adressiert über den englischen SRD-Namen — die Form, in der Zauber-Zugang und
 * Merkmals-Grants aus der Bibliothek kommen. Abgeleitet, damit es EINE Labelquelle bleibt.
 */
export const ABILITY_LABEL_BY_NAME: Record<AbilityName, string> = Object.fromEntries(
  ABILITY_KEYS.map((k, i) => [ABILITY_NAMES[i], ABILITY_LABEL[k]]),
) as Record<AbilityName, string>;

const NAME_TO_KEY = new Map<string, AbilityKey>(
  ABILITY_NAMES.map((name, i) => [name.toLowerCase(), ABILITY_KEYS[i]]),
);

/** Beliebige Schreibweise auf den Schlüssel („Wisdom", „wisdom", „ wis ") — der LLM-/Open5e-Rand. */
export function abilityKeyOf(raw: string | undefined | null): AbilityKey | undefined {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return undefined;
  const byName = NAME_TO_KEY.get(s);
  if (byName) return byName;
  return (ABILITY_KEYS as readonly string[]).includes(s) ? (s as AbilityKey) : undefined;
}

/** Der geschlossene Record über alle sechs Schlüssel — die einzige Stelle mit dem `fromEntries`-Cast. */
export const abilityRecordOf = <T>(value: (key: AbilityKey) => T): Record<AbilityKey, T> =>
  Object.fromEntries(ABILITY_KEYS.map((k) => [k, value(k)])) as Record<AbilityKey, T>;

const abilityRecord = <T extends z.ZodTypeAny>(field: T) => z.object(abilityRecordOf(() => field));

export const abilityScoresSchema = abilityRecord(z.number().int().default(10)).default(() =>
  abilityRecordOf(() => 10),
);

export const abilityModsSchema = abilityRecord(z.number().int().default(0)).default(() =>
  abilityRecordOf(() => 0),
);

export const abilityFlagsSchema = abilityRecord(z.boolean().default(false)).default(() =>
  abilityRecordOf(() => false),
);
export type AbilityFlags = z.infer<typeof abilityFlagsSchema>;

/** Monster/NPC: sechs Pflichtfelder ohne Einzel-Default, ein Default fürs ganze Objekt. */
export const abilityStatsSchema = abilityRecord(z.number().int()).default(() =>
  abilityRecordOf(() => 10),
);
export type AbilityStats = z.infer<typeof abilityStatsSchema>;

export function mod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Modifikator in Bogen-Schreibweise: 12 → „+1", 8 → „-1". */
export const modStr = (score: number): string => sign(mod(score));
