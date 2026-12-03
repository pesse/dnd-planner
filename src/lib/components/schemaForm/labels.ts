/**
 * Deutsche Beschriftung der Schema-Formulare. Regelvokabular kommt aus seinen eigenen Tabellen;
 * hier stehen nur die Strukturbegriffe der Deklarationen.
 */
import { ABILITY_LABEL, ABILITY_LABEL_BY_NAME } from '$lib/schemas/abilities';
import { CONDITIONS, SPELL_SCHOOLS } from '$lib/schemas/vocabulary';
import { DAMAGE_TYPE_LABELS, PROPERTY_LABELS } from '$lib/domain/core/itemLabels';
import { skillLabelDe } from '$lib/schemas/skills';
import type { ZodType } from 'zod';
import { nodeOf, unwrap, variantIndex } from './introspect';
import { linkLabels } from '$lib/utils/text';

const FIELD: Record<string, string> = {
  kind: 'Art',
  base: 'Basis',
  abilities: 'Attribute',
  shield: 'auch mit Schild',
  value: 'Wert',
  when: 'Bedingung',
  condition: 'Lage (EN)',
  conditionDe: 'Lage (DE)',
  attack: 'Angriff',
  damage: 'Schaden',
  roll: 'Wurf',
  range: 'Reichweite',
  weapons: 'nur Waffen (Item-Key)',
  properties: 'nur Eigenschaften',
  damageTypes: 'nur Schadensarten',
  spellAttacks: 'auch Zauberangriffe',
  self: 'nur dieses Stück',
  pactWeapon: 'nur Paktwaffe',
  dice: 'Würfel',
  damageType: 'Schadensart',
  ability: 'Attribut',
  count: 'Anzahl',
  aura: 'Aura (Merkmals-Key)',
  radiusFeet: 'Radius (Fuß)',
  savingThrows: 'Rettungswürfe',
  resistances: 'Resistenzen',
  immunities: 'Immunitäten',
  conditionImmunities: 'Zustandsimmunitäten',
  reduction: 'Schadensminderung',
  types: 'Schadensarten',
  amount: 'Betrag',
  effect: 'Wirkung (EN)',
  effectDe: 'Wirkung (DE)',
  deathSave: 'Todesrettungswürfe',
  skills: 'Fertigkeiten',
  mode: 'Bewegungsart',
  feet: 'Fuß',
  bonus: 'erhöht statt festlegen',
  hover: 'schweben',
  sense: 'Sinn',
  stacks: 'addiert sich',
  abilityMod: 'Attribut',
  min: 'mindestens',
  column: 'Tabellenspalte',
  byLevel: 'je Stufe',
  perLevel: 'pro Stufe',
  divide: 'geteilt durch',
  round: 'Runden',
  sum: 'Summanden',
  // Zauberwirken
  fixed: 'festes Attribut',
  choose: 'zur Wahl',
  sameAs: 'wie bei Merkmal (Key)',
  fromIncrease: 'aus der Attributserhöhung',
  own: 'Attribut der eigenen Zauberquelle',
  fixedDc: 'fester SG',
  fixedAttack: 'fester Angriffsbonus',
  quotas: 'Kontingente',
  patches: 'Änderungen an fremden Kontingenten',
  swap: 'Tausch gewählter Zauber',
  spells: 'Zauber',
  cantrips: 'Zaubertricks',
  blocks: 'Sperren',
  state: 'Zustand',
  concentration: 'Konzentration',
  id: 'Kennung',
  since: 'ab Stufe',
  tier: 'Stufe der Verfügbarkeit',
  levels: 'Grade',
  pool: 'Pool',
  lists: 'Klassenlisten (EN-Key)',
  listMode: 'Listen',
  schools: 'Schulen',
  ritual: 'nur Rituale',
  from: 'aus Kontingent',
  names: 'feste Zauber (EN)',
  fromDescTable: 'aus der Tabelle der Beschreibung',
  descTable: 'Tabellentitel',
  into: 'zusätzlich in Kontingent',
  feature: 'Merkmal (Key, leer = dieses)',
  quota: 'Kontingent (Kennung)',
  castableIn: 'wirkbar auch in',
  exceptCostlyMaterial: 'außer mit teurem Material',
  waiveComponents: 'Komponenten entfallen',
  omit: 'entfallen',
  keepCostlyMaterial: 'teures Material bleibt',
  whenDe: 'Bedingung (DE)',
  cast: 'Wirkwege',
  per: 'je',
  resource: 'Vorrat',
  labelDe: 'Bezeichnung (DE)',
  requiresPrepared: 'nur vorbereitet',
  set: 'neue Werte',
  // Vorräte
  pools: 'Vorräte',
  mods: 'Änderungen an Vorräten',
  recharge: 'Auffüllen',
  shortRestRegain: 'kurze Rast gibt zurück',
  shared: 'geteilter Pool',
  restoreBy: 'zurückholen durch',
  noteDe: 'Bogenhinweis (DE)',
  shape: 'Form',
  max: 'Maximum',
  combine: 'Mehrklassen',
  columns: 'Spalten je Grad',
  countColumn: 'Spalte Anzahl',
  levelColumn: 'Spalte Grad',
  rolled: 'ausgewürfelt',
  die: 'Würfel',
  level: 'Grad',
  exactly: 'genau dieser Grad',
  pact: 'nur Paktplatz',
  target: 'Ziel',
  addMax: 'Maximum plus',
  // Gegenstände
  onSetBy: 'nur auf Wert von (Item-Key)',
  descDe: 'Beschreibung (DE)',
  options: 'Ausprägungen',
};

const VALUE: Record<string, string> = {
  // Arten (kind) der Unions
  unarmored: 'Basis ohne Rüstung',
  bonus: 'fester Zuschlag',
  dice: 'Zusatzwürfel',
  ability: 'anderes Attribut',
  situational: 'Zuschlag in einer Lage',
  advantage: 'Vorteil',
  note: 'Hinweis ohne Zahl',
  form: 'eigene RK in einer Lage',
  proficient: 'Übung mit der Waffe',
  attackCount: 'Angriffe je Aktion',
  slots: 'Zauberplatz',
  uses: 'freie Anwendungen',
  'at-will': 'nach Belieben',
  resource: 'aus einem Vorrat',
  ritual: 'als Ritual',
  slot: 'Zauberplatz',
  counter: 'Einsätze',
  points: 'Punkte',
  // Bedingungen und Takte
  always: 'immer',
  armored: 'in Rüstung',
  unarmoredNoShield: 'ohne Rüstung und Schild',
  any: 'alle',
  melee: 'Nahkampf',
  ranged: 'Fernkampf',
  attack: 'Angriff',
  damage: 'Schaden',
  walk: 'Gehen',
  climb: 'Klettern',
  swim: 'Schwimmen',
  fly: 'Fliegen',
  speed: '= Bewegungsrate',
  'double-speed': '= doppelte Bewegungsrate',
  darkvision: 'Dunkelsicht',
  blindsight: 'Blindsicht',
  tremorsense: 'Erschütterungssinn',
  truesight: 'Wahre Sicht',
  'proficiency-bonus': 'Übungsbonus',
  'long-rest': 'lange Rast',
  'short-rest': 'kurze Rast',
  dawn: 'Morgengrauen',
  none: 'nie',
  known: 'bekannt (nicht wirkbar)',
  prepared: 'vorbereitet',
  union: 'alle zusammen',
  'choose-one': 'eine davon wählen',
  'level-up-one': 'einen je Stufenaufstieg',
  'short-rest-one': 'einen je kurze Rast',
  'long-rest-one': 'einen je lange Rast',
  'long-rest-all': 'alle je lange Rast',
  'wild-shape': 'Tiergestalt',
  rage: 'Kampfrausch',
  kept: 'bleibt',
  ends: 'endet',
  verbal: 'verbal',
  somatic: 'Gesten',
  material: 'Material',
  slotted: 'Grade mit Zauberplätzen',
  'cantrip-or-slotted': 'Zaubertrick oder Grade mit Plätzen',
  'caster-level': 'Zauberwirker-Stufe addieren',
  highest: 'höchste zählt',
  down: 'ab',
  up: 'auf',
  standard: 'normale Zauberplätze',
  option: 'Antwort der Wahl ist',
  pick: 'gewählt wurde',
  set: 'beträgt',
  add: 'Zuschlag',
  ...ABILITY_LABEL,
  ...ABILITY_LABEL_BY_NAME,
  ...DAMAGE_TYPE_LABELS,
  ...CONDITIONS,
  ...SPELL_SCHOOLS,
  ...PROPERTY_LABELS,
};

/** Freitexte, die selten in eine Zeile passen. */
export const MULTILINE = new Set(['condition', 'conditionDe', 'effect', 'effectDe', 'noteDe', 'whenDe', 'descDe']);

export const fieldLabel = (key: string): string => FIELD[key] ?? key;

export function valueLabel(value: unknown): string {
  if (typeof value !== 'string') return String(value);
  return VALUE[value] ?? skillLabelDe(value);
}

/** Bekannte Schlüssel eines Records; `when` nimmt nur diese zwei. */
export const RECORD_KEYS: Record<string, string[]> = { when: ['option', 'pick'] };

/** Varianten einer Union ohne `kind`, benannt nach ihrem tragenden Feld. */
const VARIANT_BY_KEY: Record<string, string> = {
  base: 'Formel',
  sum: 'Summe',
  abilityMod: 'Attributsmodifikator',
  column: 'Tabellenspalte',
  byLevel: 'je Stufe',
  columns: 'Spalten je Grad',
  countColumn: 'Anzahl- und Grad-Spalte',
};

export const variantKeyLabel = (key: string): string => VARIANT_BY_KEY[key] ?? fieldLabel(key);

const KIND_LABEL: Record<string, string> = {
  string: 'fest', number: 'fester Wert', boolean: 'ja/nein', array: 'Auswahl', record: 'je Stufe',
};

export function variantLabel(option: ZodType, discriminator?: string): string {
  const n = nodeOf(unwrap(option).inner);
  if (n.kind === 'literal') return valueLabel(n.value);
  if (n.kind === 'enum') return n.values.map(valueLabel).join(' / ');
  if (n.kind !== 'object') return KIND_LABEL[n.kind] ?? n.kind;
  const tag = discriminator && n.fields.find(([k]) => k === discriminator);
  if (tag) {
    const lit = nodeOf(unwrap(tag[1]).inner);
    if (lit.kind === 'literal') return valueLabel(lit.value);
  }
  const first = n.fields.find(([, s]) => !unwrap(s).optional && !unwrap(s).hasDefault) ?? n.fields[0];
  return first ? variantKeyLabel(first[0]) : '—';
}

const SUMMARY_MAX = 90;

function scalarText(schema: ZodType, value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  const n = nodeOf(unwrap(schema).inner);
  if (n.kind === 'array') {
    if (!Array.isArray(value) || !value.length) return '';
    const parts = value.map((v) => scalarText(n.item, v)).filter(Boolean);
    return parts.length === value.length ? parts.join(', ') : `${value.length}×`;
  }
  if (n.kind === 'union') return scalarText(n.options[variantIndex(n.options, value, n.discriminator)], value);
  if (n.kind === 'object') {
    if (typeof value !== 'object') return '';
    return summaryOf(schema, value, 2);
  }
  if (n.kind === 'record')
    return typeof value === 'object'
      ? Object.entries(value as object).map(([k, v]) => `${valueLabel(k)} ${valueLabel(v)}`).join(', ')
      : '';
  if (n.kind === 'boolean') return value ? '✓' : '';
  return typeof value === 'object' ? '' : linkLabels(valueLabel(value));
}

/** Eine Zeile über einen Listeneintrag: die ersten gefüllten Felder mit Beschriftung. */
export function summaryOf(schema: ZodType, value: unknown, maxFields = 4): string {
  const n = nodeOf(unwrap(schema).inner);
  if (n.kind === 'union') return summaryOf(n.options[variantIndex(n.options, value, n.discriminator)], value, maxFields);
  if (n.kind !== 'object' || typeof value !== 'object' || !value) return scalarText(schema, value);
  const obj = value as Record<string, unknown>;
  const parts: string[] = [];
  for (const [k, s] of n.fields) {
    if (parts.length >= maxFields) break;
    const lit = nodeOf(unwrap(s).inner);
    if (lit.kind === 'literal') { parts.push(valueLabel(obj[k] ?? lit.value)); continue; }
    const w = unwrap(s);
    if (w.hasDefault && JSON.stringify(obj[k]) === JSON.stringify(w.defaultValue)) continue;
    const text = scalarText(s, obj[k]);
    if (!text) continue;
    parts.push(k === 'id' ? text : `${fieldLabel(k)} ${text}`);
  }
  const line = parts.join(' · ');
  return line.length > SUMMARY_MAX ? `${line.slice(0, SUMMARY_MAX - 1)}…` : line;
}
