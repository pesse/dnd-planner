/**
 * Gerechnete Kampfwerte samt `combatAdjustments`. Bogen, Druck und KI-Kontext zeigen sie über
 * `withCombatFallbacks`, solange kein Altwert eingetragen ist; in die Datei kommen sie nie.
 */
import type { Character, CharacterClass } from '../../schemas/characterSchema';
import { totalLevel } from '../../schemas/classLevelText';
import { abilityRecordOf, type AbilityScores, mod } from '../../schemas/abilities';
import { adjustmentSum, type CombatAdjustments } from '../../schemas/combatAdjustment';
import type { FeatureGrant } from '../../schemas/grants';
import type { InitiativeEffect } from '../../schemas/initiative';
import { SKILL_DEFS } from '../../schemas/skills';
import { armorClassDerivation, type ArmorClassFeature } from './armorClass';
import { declaredSpeed, speedMeters } from '../core/characterProperties';
import { effectiveProficiencyBonus, proficiencyBonus } from '../core/classProgression';
import { sign } from '../../utils/num';
import { featureIdOf } from '../../utils/text';
import { effectiveScores, inventoryAbilityEffects } from './effectiveAbilities';
import { adjustmentRows } from './hitPointDerivation';
import { checkSources, skillCheckEffects, skillValues, type CheckSource } from './abilityChecks';
import { hpBasisOf, hpLibraryParts, hpMaxTotal, type HpLibraryParts } from './hitPoints';
import { hitDiceText, type HitDieStock } from './hitDice';
import { savingThrowInputs } from './savingThrows';
import type { FeatureRules } from './characterFeatures';
import type { RulesContext } from '../rulesContext';
import { resolveSaveBonus } from './saveBonus';
import type { IdleItem, WornItem } from '../core/wornItems';

export interface CombatFallbacks {
  /** null, solange Bibliotheken und Merkmale laden. */
  ac: number | null;
  /** null, solange die Bibliothek lädt oder die Würfelsumme unbekannt ist. */
  hpMax: number | null;
  /** Leer, solange die Bibliothek lädt oder ein Trefferwürfel unbekannt ist. */
  hitDice: HitDieStock[];
  conMod: number;
  /** '' ohne Deklaration oder solange die Merkmale laden. */
  speed: string;
  /** Das Merkmal, das die Bewegungsrate festlegt, dann die Anpassungen; leer ohne Deklaration. */
  speedRows: { labelDe: string; feet: number }[];
  level: number;
  /** Aus der Stufe samt Anpassungen, unabhängig vom eingetragenen Wert. */
  proficiencyBonus: number;
  /** Der Wert der Stufe, dann die Anpassungen. */
  proficiencyBonusRows: { labelDe: string; value: number }[];
  /** Mit Vorzeichen, wie `character.initiative` ihn führt. */
  initiative: string;
  initiativeRows: { labelDe: string; value: number }[];
  /** Die Merkmale, die Vorteil auf Initiative geben. */
  initiativeAdvantage: string[];
  /** Ersetzt die Werte der Datei — `skillValues` sagt, warum. */
  skills?: Character['skills'];
  /** 10 + Wahrnehmung, +5 bei bedingungslosem Vorteil; fehlt wie `skills`. */
  passivePerception?: string;
}

type FallbackFeature = { key?: string; name: string; grants?: FeatureGrant };

function initiativeEffects(features: readonly FallbackFeature[]): { labelDe: string; effect: InitiativeEffect }[] {
  const seen = new Set<string>();
  return features.flatMap((f) => {
    const id = featureIdOf(f);
    if (seen.has(id)) return [];
    seen.add(id);
    return (f.grants?.initiative ?? []).map((effect) => ({ labelDe: f.name, effect }));
  });
}

export function combatFallbacks(input: {
  classes: readonly CharacterClass[];
  /** Der eingetragene; ein Initiative-Zuschlag addiert den wirksamen. */
  proficiencyBonus?: number | null;
  /** Aus der RK-Herleitung, die `combatAdjustments.ac` schon enthält. */
  acTotal: number | null;
  /** Aus `hpMaxTotal`, das `combatAdjustments.hpMax` schon enthält. */
  hpTotal: number | null;
  hitDice?: HitDieStock[];
  /** null, solange die Merkmale laden. */
  features: readonly FallbackFeature[] | null;
  /** Wirksame Modifikatoren, samt Gegenständen. */
  mods: AbilityScores;
  combatAdjustments?: CombatAdjustments;
  /** Ohne fehlt `skills` im Ergebnis; das Formular rechnet sie selbst. */
  skills?: Character['skills'];
  alleskoenner?: boolean;
}): CombatFallbacks {
  const classes = [...input.classes];
  const adj = input.combatAdjustments;
  const declared = input.features ? declaredSpeed(input.features) : null;
  const speedRows = declared
    ? [{ labelDe: declared.labelDe, feet: declared.feet }, ...adjustmentRows(adj?.speed).map((r) => ({ labelDe: r.labelDe, feet: r.value }))]
    : [];
  const level = totalLevel(classes);
  const effects = initiativeEffects(input.features ?? []);
  const profBonus = effectiveProficiencyBonus({ ...input, classes });
  const initiativeRows = [
    { labelDe: 'GES', value: input.mods.dex },
    ...effects.flatMap(({ labelDe, effect }) =>
      effect.kind === 'bonus' ? [{ labelDe, value: resolveSaveBonus(effect.value, input.mods, profBonus) }] : []),
    ...adjustmentRows(adj?.initiative),
  ];
  return {
    ac: input.acTotal,
    hpMax: input.hpTotal,
    hitDice: input.hitDice ?? [],
    conMod: input.mods.con,
    speed: declared ? speedMeters(declared.feet + adjustmentSum(adj?.speed)) : '',
    speedRows,
    level,
    proficiencyBonus: effectiveProficiencyBonus({ classes, combatAdjustments: adj }),
    proficiencyBonusRows: [{ labelDe: `Stufe ${level}`, value: proficiencyBonus(level) }, ...adjustmentRows(adj?.proficiencyBonus)],
    initiative: sign(initiativeRows.reduce((n, r) => n + r.value, 0)),
    initiativeRows,
    initiativeAdvantage: effects.flatMap(({ labelDe, effect }) => effect.kind === 'advantage' ? [labelDe] : []),
    ...(input.skills ? shownSkills(input.skills, input.alleskoenner ?? false, checkSources(input.features ?? []), { mods: input.mods, profBonus }) : {}),
  };
}

const PERCEPTION = SKILL_DEFS.find((d) => d.en === 'Perception')!;

function shownSkills(
  skills: Character['skills'],
  alleskoenner: boolean,
  checks: readonly CheckSource[],
  ctx: { mods: AbilityScores; profBonus: number },
): Pick<CombatFallbacks, 'skills' | 'passivePerception'> {
  const values = skillValues({ skills, alleskoenner }, checks, ctx);
  const advantage = skillCheckEffects(PERCEPTION, checks, ctx).advantage;
  return { skills: values, passivePerception: String(10 + values[PERCEPTION.key].value + (advantage ? 5 : 0)) };
}

type FallbackCharacter = Pick<Character, 'ac' | 'hpMax' | 'hpDiceTotal' | 'combatAdjustments' | 'classes' | 'proficiencyBonus' | 'skills' | 'alleskoenner'>;

/** Für Aufrufer, die Inventar, Merkmale und TP-Basis schon geladen haben (Druck). */
export function combatFallbacksFrom(
  c: FallbackCharacter,
  loaded: { worn: readonly WornItem[]; idle: readonly IdleItem[]; features: readonly ArmorClassFeature[] },
  scores: AbilityScores,
  hp: HpLibraryParts | null,
): CombatFallbacks {
  const mods = abilityRecordOf((k) => mod(scores[k]));
  const ac = armorClassDerivation({ ac: c.ac, ...loaded, mods, adjustments: c.combatAdjustments?.ac });
  const hpTotal = hp && hpMaxTotal(c, hpBasisOf(c.classes, mod(scores.con), hp));
  return combatFallbacks({ ...c, acTotal: ac.total, hpTotal, hitDice: hp?.hitDice, features: loaded.features, mods });
}

export type CombatRules = FeatureRules & Pick<RulesContext, 'items'>;

export function characterCombatFallbacks(c: Character, ctx: CombatRules): CombatFallbacks {
  const effects = inventoryAbilityEffects(c.inventory ?? [], ctx);
  return combatFallbacksFrom(c, savingThrowInputs(c, ctx), effectiveScores(c.abilities, effects), hpLibraryParts(c, ctx));
}

export function withCombatFallbacks(c: Character, fb: CombatFallbacks): Character {
  const hpMax = c.hpMax.trim() || (fb.hpMax === null ? '' : String(fb.hpMax));
  return {
    ...c,
    ac: c.ac.trim() || (fb.ac === null ? '' : String(fb.ac)),
    initiative: c.initiative.trim() || fb.initiative,
    speed: c.speed.trim() || fb.speed,
    hpMax,
    hpCurrent: c.hpCurrent.trim() || hpMax,
    hitDice: fb.hitDice.length ? hitDiceText(fb.hitDice, c.hitDiceSpent) : c.hitDice,
    proficiencyBonus: c.proficiencyBonus ?? fb.proficiencyBonus,
    skills: fb.skills ?? c.skills,
    passivePerception: fb.passivePerception ?? c.passivePerception,
  };
}

/** Für Vorschauen ohne eigene Herleitung. */
export const withShownCombatValues = (c: Character, ctx: CombatRules): Character =>
  withCombatFallbacks(c, characterCombatFallbacks(c, ctx));
