/**
 * Angriffswerte im Auto-Modus: Bonus, Schaden, Herleitungs-Tooltips, Vergleichsform.
 * Rein — Attributsmodifikatoren und Übungsbonus kommen als `AttackCalcContext` herein.
 */
import { sign } from '../utils/num';
import { normName } from '../utils/text';
import { formatDamageDice } from '../utils/dice';
import { ftToMVal } from '../utils/units';
import { DAMAGE_TYPE_LABELS, damageTypeShort } from '../libraries/itemLabels';
import { isProficientWithWeapon, type WeaponProficiencies } from './weaponProficiency';
import { itemKeyOf } from '../schemas/item';
import { ABILITY_ABBR_DE, type AbilityScores } from '../schemas/abilities';
import type { Attack } from '../schemas/characterSchema';
import type { Item } from '../schemas/types';
import { attackEffectRows, type AppliedAttackEffects, type DeclaredAttackEffects } from './attackEffects';
import {
  castLevel, spellBonusText, spellDamageText, spellHit, spellParts,
  type SpellAttackContext, type SpellAttackSource,
} from './spellAttackCalc';

/**
 * Erfüllt von `Item` (voll geladen) und `ItemInfo` (Index-Projektion) — beide tragen dieselben
 * Waffenfelder. Als `Pick<Item, …>` statt `WeaponLike & …`: die Intersection mit einem Interface
 * verliert die implizite Indexsignatur, die `itemKeyOf` (Parameter `Record<string, unknown>`) braucht.
 */
export type WeaponAttackSource = Pick<Item,
  'name' | 'name_de' | 'index' | 'weapon_category' | 'weapon_range' | 'properties' | 'damage' | 'magic_bonus' | 'range' | 'throw_range'
>;

export interface AttackCalcContext {
  /** Alle sechs: ein Merkmal kann CHA statt STÄ/GES zählen lassen (Pakt der Klinge). */
  mods: AbilityScores;
  proficiencyBonus: number;
  /** Fehlt, solange Merkmale und Inventar nicht aufgelöst sind — dann zählt nur, was am Angriff steht. */
  declared?: DeclaredAttackEffects;
  /** Fehlt, solange die Zauberbibliothek nicht geladen ist — dann stehen die gespeicherten Werte. */
  spells?: SpellAttackContext;
}

export interface WeaponAttackContext extends AttackCalcContext {
  proficiencies: WeaponProficiencies;
  /** Löst einen erklärten Waffennamen zur Waffenart auf, damit auch magische Stücke greifen. */
  weaponByName?: (name: string) => { index?: string } | undefined;
}

export interface AttackPart {
  labelDe: string;
  value: number;
}

export interface AttackParts {
  parts: AttackPart[];
  notes: string[];
}

const ATTACK_ABILITY_LABEL: Record<string, string> = { ...ABILITY_ABBR_DE, finesse: 'Finesse' };

export function attackAbilityMod(a: Pick<Attack, 'ability'>, ctx: Pick<AttackCalcContext, 'mods'>): number {
  if (a.ability === 'dex') return ctx.mods.dex;
  if (a.ability === 'finesse') return Math.max(ctx.mods.str, ctx.mods.dex);
  return ctx.mods.str;
}

/** Das gewählte Attribut, außer ein Merkmal erlaubt ein höheres — der Spieler nähme es. */
function abilityPart(a: Attack, ctx: AttackCalcContext, declared: AppliedAttackEffects): AttackPart {
  let best: AttackPart = { labelDe: ATTACK_ABILITY_LABEL[a.ability ?? 'str'], value: attackAbilityMod(a, ctx) };
  for (const alt of declared.abilities) {
    const value = ctx.mods[alt.ability];
    if (value > best.value) best = { labelDe: `${ABILITY_ABBR_DE[alt.ability]} (${alt.labelDe})`, value };
  }
  return best;
}

type SpellRow = {
  a: Attack & { spell: NonNullable<Attack['spell']> };
  spell: SpellAttackSource;
  ctx: AttackCalcContext & { spells: SpellAttackContext };
};

/** null für Waffen — und für Zauberzeilen, deren Zauber (noch) nicht auflösbar ist. */
function spellRow(a: Attack, ctx: AttackCalcContext): SpellRow | null {
  if (!a.spell || !ctx.spells) return null;
  const spell = ctx.spells.spellOf(a.spell.key);
  return spell ? { a: a as SpellRow['a'], spell, ctx: ctx as SpellRow['ctx'] } : null;
}

function partsFor(a: Attack, ctx: AttackCalcContext, roll: 'attack' | 'damage'): AttackParts {
  const row = spellRow(a, ctx);
  if (row) return spellParts(row.a, row.spell, row.ctx, roll);
  const declared = attackEffectRows(a, ctx.declared, ctx.proficiencyBonus);
  const parts: AttackPart[] = [abilityPart(a, ctx, declared)];
  // Der Übungsbonus zählt nur beim Angriffswurf.
  if (roll === 'attack' && (a.proficient || declared.proficientBy))
    parts.push({ labelDe: a.proficient ? 'geübt' : `geübt (${declared.proficientBy})`, value: ctx.proficiencyBonus });
  if (a.magicBonus) parts.push({ labelDe: 'Magie', value: a.magicBonus });
  for (const m of a.modifiers ?? []) {
    const value = (roll === 'attack' ? m.attackBonus : m.damageBonus) || 0;
    if (value) parts.push({ labelDe: m.label.trim() || 'Effekt', value });
  }
  for (const r of declared.rows) if (r[roll]) parts.push({ labelDe: r.labelDe, value: r[roll] });
  return { parts, notes: roll === 'attack' ? declared.attackNotes : declared.damageNotes };
}

export const attackBonusParts = (a: Attack, ctx: AttackCalcContext): AttackParts => partsFor(a, ctx, 'attack');
export const attackDamageParts = (a: Attack, ctx: AttackCalcContext): AttackParts => partsFor(a, ctx, 'damage');

const partSum = (p: AttackParts): number => p.parts.reduce((n, x) => n + x.value, 0);

export function computeAttackBonus(a: Attack, ctx: AttackCalcContext): string {
  if (a.spell) {
    const row = spellRow(a, ctx);
    return row ? spellBonusText(row.spell.attack, attackBonusParts(a, ctx)) : a.bonus;
  }
  return sign(partSum(attackBonusParts(a, ctx)));
}

/** Die Würfel vor allen Zuschlägen — bei Zaubern auf Stufe und Grad hochgerechnet. */
export function attackBaseDice(a: Attack, ctx: AttackCalcContext): string {
  const row = spellRow(a, ctx);
  if (!row) return (a.baseDamage ?? '').trim();
  const hit = spellHit(row.spell, row.ctx.spells.characterLevel, castLevel(a, row.spell));
  return spellDamageText(hit, { parts: [], notes: [] });
}

export function computeAttackDamage(a: Attack, ctx: AttackCalcContext): string {
  if (a.spell) {
    const row = spellRow(a, ctx);
    if (!row) return a.damage;
    const hit = spellHit(row.spell, row.ctx.spells.characterLevel, castLevel(a, row.spell));
    return spellDamageText(hit, attackDamageParts(a, ctx));
  }
  const base = (a.baseDamage ?? '').trim();
  if (!base) return '';
  const m = partSum(attackDamageParts(a, ctx));
  return formatDamageDice(base) + (m !== 0 ? sign(m) : '');
}

const tipLines = (p: AttackParts): string[] =>
  [...p.parts.map((x) => `${x.labelDe} ${sign(x.value)}`), ...p.notes.map((n) => `· ${n}`)];

export function attackBonusTip(a: Attack, ctx: AttackCalcContext): string {
  if (a.spell && !spellRow(a, ctx)) return 'Zauber nicht in der Bibliothek gefunden — gespeicherter Wert';
  return [...tipLines(attackBonusParts(a, ctx)), `= ${computeAttackBonus(a, ctx)}`].join('\n');
}

export function attackDamageTip(a: Attack, ctx: AttackCalcContext): string {
  if (a.spell && !spellRow(a, ctx)) return 'Zauber nicht in der Bibliothek gefunden — gespeicherter Wert';
  const base = attackBaseDice(a, ctx);
  if (!base) return 'Kein Schadenswürfel eingetragen';
  return [`Würfel ${formatDamageDice(base)}`, ...tipLines(attackDamageParts(a, ctx)), `= ${computeAttackDamage(a, ctx)}`].join('\n');
}

/**
 * Angleichungen, ohne die eine Zeile nach dem Speichern dauerhaft grün bliebe: leeres
 * `modifiers` und leere `note` gelten wie keins, und im Auto-Modus trägt der State noch
 * den Text vom Anlegen, während in die Datei der berechnete Wert geht.
 */
export function attackForDiff(a: Attack, ctx: AttackCalcContext): Attack {
  const r = { ...a };
  if (!r.modifiers?.length) delete r.modifiers;
  if (!r.pactWeapon) delete r.pactWeapon;
  if (!r.note?.trim()) delete r.note;
  if (r.auto) {
    r.bonus = computeAttackBonus(r, ctx);
    r.damage = computeAttackDamage(r, ctx);
  }
  return r;
}

export function attackForSave(a: Attack, ctx: AttackCalcContext): Attack {
  const modifiers = (a.modifiers ?? [])
    .filter((m) => m.label.trim() !== '' || m.attackBonus !== 0 || m.damageBonus !== 0)
    .map((m) => ({ ...m }));
  const out = a.auto
    ? { ...a, bonus: computeAttackBonus(a, ctx), damage: computeAttackDamage(a, ctx) }
    : { ...a };
  // Leeres `modifiers` NICHT schreiben, sonst bliebe der Diff gegen den geladenen
  // Stand für jede Waffe ohne Effekte dauerhaft „geändert".
  if (modifiers.length) out.modifiers = modifiers;
  else delete out.modifiers;
  if (out.note?.trim()) out.note = out.note.trim();
  else delete out.note;
  if (!out.pactWeapon) delete out.pactWeapon;
  return out;
}

export function blankAttack(): Attack {
  return {
    name: '', bonus: '', damage: '', type: '', range: '',
    auto: true, ability: 'str', proficient: false, baseDamage: '', magicBonus: 0, modifiers: [],
    note: '',
  };
}

/**
 * Position des Angriffs zu einer Waffe, `-1` wenn keiner eingetragen ist. Link vor Name
 * wie `matchByRef`: Angriffe aus der Zeit vor `sourceKey` tragen nur den Anzeigenamen.
 */
export function attackIndexOf(attacks: Attack[], ref: { sourceKey?: string; name: string }): number {
  const key = ref.sourceKey?.trim();
  if (key) {
    const i = attacks.findIndex((a) => a.sourceKey?.trim() === key);
    if (i >= 0) return i;
  }
  const name = normName(ref.name);
  return name ? attacks.findIndex((a) => normName(a.name) === name) : -1;
}

export function buildAttackFromWeapon(item: WeaponAttackSource, ctx: WeaponAttackContext): Attack {
  const name = item.name_de ?? item.name;
  const isRanged = item.weapon_range === 'Ranged';
  const isFinesse = (item.properties ?? []).some((p) => p.index === 'finesse');
  const ability: Attack['ability'] = isRanged ? 'dex' : (isFinesse ? 'finesse' : 'str');

  const proficient = isProficientWithWeapon(ctx.proficiencies, item, ctx.weaponByName);

  const baseDamage = item.damage?.damage_dice ? formatDamageDice(item.damage.damage_dice) : '';
  const magicBonus = item.magic_bonus ?? 0;

  const damageTypeIdx = item.damage?.damage_type?.index ?? '';
  const damageTypeLabel = DAMAGE_TYPE_LABELS[damageTypeIdx] ?? item.damage?.damage_type?.name ?? '';

  let range = '';
  if (isRanged && item.range) {
    const n = ftToMVal(item.range.normal);
    const l = item.range.long ? ftToMVal(item.range.long) : null;
    range = l ? `${n}/${l} m` : `${n} m`;
  } else if (item.throw_range) {
    const n = ftToMVal(item.throw_range.normal);
    const l = ftToMVal(item.throw_range.long);
    range = `Nah (Wurf ${n}/${l} m)`;
  } else {
    range = 'Nah';
  }

  const atk: Attack = {
    name, sourceKey: itemKeyOf(item) || undefined,
    bonus: '', damage: '', type: damageTypeShort(damageTypeLabel), range,
    auto: true, ability, proficient, baseDamage, magicBonus, modifiers: [],
  };
  atk.bonus = computeAttackBonus(atk, ctx);
  atk.damage = computeAttackDamage(atk, ctx);
  return atk;
}

/** Mutiert `a` in place — der Aufrufer hält das Angriffsobjekt reaktiv. */
export function toggleAttackMode(a: Attack, ctx: AttackCalcContext): void {
  if (a.auto) {
    // Nach manuell: die berechneten Werte als Freitext einfrieren, sonst stünde dort nichts.
    a.bonus = computeAttackBonus(a, ctx);
    a.damage = computeAttackDamage(a, ctx);
    a.auto = false;
    return;
  }
  if (a.spell) {
    a.modifiers ??= [];
    a.auto = true;
    return;
  }
  a.ability ??= 'str';
  a.proficient ??= false;
  a.magicBonus ??= 0;
  a.modifiers ??= [];
  if (a.baseDamage == null || a.baseDamage === '') {
    // Rückweg nach auto: den Würfel aus dem eingefrorenen Freitext zurückgewinnen.
    const m = a.damage.match(/^\s*(\d*\s*[WwDd]\s*\d+)/);
    a.baseDamage = m ? m[1].replace(/\s/g, '').replace(/[dD]/, 'W') : '';
  }
  a.auto = true;
}
