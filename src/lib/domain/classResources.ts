/**
 * Die Zahlenspalten der Klassentabelle als Bogen-Blöcke: was ein Zähler ist (Kästchen zum
 * Abstreichen), was ein skalierender Wert (Zahl) und was schon anderswo auf dem Bogen steht.
 */
import { formatDamageDice } from '$lib/utils/dice';
import { ftToM } from '$lib/utils/units';

export type ResourceKind = 'skip' | 'count' | 'value';

export type ResourceColumnDef =
  | { kind: 'skip' }
  | { kind: 'count' | 'value'; labelDe: string };

const skip = { kind: 'skip' } as const;

/**
 * Total über die Spaltennamen, die der Vault führt — auch die `skip`-Zeilen, denn sonst
 * bräuchte es daneben eine zweite, hand gepflegte Ausschlussliste. Der Schlüssel ist der
 * rohe v2-Spaltenname, es gibt keinen Rückweg vom deutschen Label zur Spalte.
 */
export const CLASS_RESOURCE_COLUMNS: Record<string, ResourceColumnDef> = {
  '1st': skip, '2nd': skip, '3rd': skip, '4th': skip, '5th': skip,
  '6th': skip, '7th': skip, '8th': skip, '9th': skip,
  'Slot Level': skip,
  'Spell Slots': skip,
  'Prepared Spells': skip,
  Cantrips: skip,
  'Cantrips Known': skip,
  'Proficiency Bonus': skip,
  'Weapon Mastery': skip,
  'Eldritch Invocations': skip,
  'Maneuvers Known': skip,

  Rages: { kind: 'count', labelDe: 'Kampfrausch' },
  'Sorcery Points': { kind: 'count', labelDe: 'Zaubereipunkte' },
  'Focus Points': { kind: 'count', labelDe: 'Fokuspunkte' },
  'Channel Divinity': { kind: 'count', labelDe: 'Göttliche Macht fokussieren' },
  'Second Wind': { kind: 'count', labelDe: 'Durchschnaufen' },
  // 2024 ist das die Zahl der Jägermal-Einsätze pro langer Rast, kein Gegnertyp.
  'Favored Enemy': { kind: 'count', labelDe: 'Erzfeind' },
  'Wild Shape': { kind: 'count', labelDe: 'Tiergestalt' },
  'Superiority Dice': { kind: 'count', labelDe: 'Überlegenheitswürfel' },

  'Rage Damage': { kind: 'value', labelDe: 'Rauschschaden' },
  'Sneak Attack': { kind: 'value', labelDe: 'Hinterhältiger Angriff' },
  'Martial Arts': { kind: 'value', labelDe: 'Kampfkunst' },
  'Unarmoed Movement': { kind: 'value', labelDe: 'Bewegung ohne Rüstung' },
  'Bardic Die': skip,
};

export interface ValueTrack {
  column: string;
  label: string;
  /** Der Spaltenwert in Bogen-Schreibweise: `1W6` statt `1d6`, Meter statt Fuß. */
  text: string;
}

const isEmpty = (raw: string): boolean => !raw.trim() || /^[—–-]$/.test(raw.trim());

/** Die Tabelle kommt englisch aus Open5e — der Bogen ist deutsch und metrisch. */
const sheetValue = (raw: string): string =>
  formatDamageDice(raw.trim()).replace(/(\d+)\s*ft\.?/gi, (_, ft) => ftToM(Number(ft)));

/**
 * Aus den Spalten EINER Klassenstufe. Eine unbekannte Spalte fällt still heraus — dieselbe
 * Degradation wie `getProgressionByKey → null`, damit Homebrew den Bogen nicht sprengt.
 * Die `count`-Spalten stehen NICHT hier: sie sind Vorräte und kommen aus `grantsResource`.
 */
export function valueTracks(columns: Record<string, string>): ValueTrack[] {
  const tracks: ValueTrack[] = [];
  for (const [column, def] of Object.entries(CLASS_RESOURCE_COLUMNS)) {
    if (def.kind !== 'value') continue;
    const raw = columns[column];
    if (raw === undefined || isEmpty(raw)) continue;
    tracks.push({ column, label: def.labelDe, text: sheetValue(raw) });
  }
  return tracks;
}
