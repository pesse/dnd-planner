/**
 * Der Schema-Spiegel des Charakter-Formulars: Datei → Formularfelder → Datei.
 * Rein und total — `CharacterFormPatch` deckt jedes Feld ab, das das Formular besitzt,
 * ein neues Schema-Feld ist damit ein Compile-Fehler statt einer stillen Lücke.
 */
import { SKILL_DEFS } from '../schemas/skills';
import type { AbilityFlags, AbilityScores } from '../schemas/abilities';
import { formatClassLevel, totalLevel } from '../schemas/classLevelText';
import { effectiveProficiencyBonus } from '../domain/core/classProgression';
import { attackForSave } from './attackCalc';
import type { AttackCalcContext, SpellAttackContext } from './attackContext';
import type { DeclaredAttackEffects } from '../domain/derived/attackEffects';
import { skillValues, type CheckSource } from '../domain/derived/abilityChecks';
import { effectiveMods, type WornAbilityEffect } from '../domain/derived/effectiveAbilities';
import {
  emptyPersonal, emptyProficiencies,
  type Attack, type Character, type CharacterBackground, type CharacterClass,
  type CharacterSpecies, type OptionPick, type PersonalData, type Presentation, type ProficiencyFlags,
} from '../schemas/characterSchema';
import type { CharacterSpellcasting } from '../schemas/spellcasting';
import type { ResourceAdjustment } from '../schemas/resource';
import type { ManualDefense } from '../schemas/defense';
import { COMBAT_STATS, emptyCombatAdjustments, type CombatAdjustments } from '../schemas/combatAdjustment';
import { cloneSpellcasting, emptySpellcasting, pruneSpellcasting } from '../domain/spellcasting/write';
import type { HitDiceSpent } from '../domain/derived/hitDice';

type InventoryLine = Character['inventory'][number];
type Currency = Character['currency'];
type SkillFlags = { prof: boolean; exp: boolean };

export interface CharacterFormFields {
  name: string;
  classes: CharacterClass[];
  playerName: string;
  backgroundRef: CharacterBackground;
  background: string;
  species: CharacterSpecies;
  race: string;
  xp: string;
  abilities: AbilityScores;
  ac: string;
  initiative: string;
  speed: string;
  hpMax: string;
  hpCurrent: string;
  hpTemp: string;
  heroicInspiration: boolean;
  exhaustion: number;
  /** null = aus der Stufe (`effectiveProficiencyBonus`). */
  proficiencyBonus: number | null;
  hitDice: string;
  hitDiceSpent: HitDiceSpent;
  /** null = noch nie festgestellt (`hpDiceTotalOf`). */
  hpDiceTotal: number | null;
  combatAdjustments: CombatAdjustments;
  saveProfs: AbilityFlags;
  skillFlags: Record<string, SkillFlags>;
  attacks: Attack[];
  classFeatures: string;
  traits: string;
  ideals: string;
  bonds: string;
  flaws: string;
  languages: string[];
  tools: string[];
  alleskoenner: boolean;
  currency: Currency;
  inventory: InventoryLine[];
  inventoryNotes: string;
  spellcasting: CharacterSpellcasting;
  resourceAdjustments: ResourceAdjustment[];
  personal: PersonalData;
  proficiencies: ProficiencyFlags;
  masteries: string[];
  attackRiderSpells: string[];
  manualDefenses: ManualDefense[];
  optionPicks: OptionPick[];
  portraitFile: string;
  figureFile: string;
  presentation: Presentation | '';
  companion: CompanionFields;
}

/** Im Formular immer beide Felder, in der Datei zusammen nichts oder ein Objekt. */
export interface CompanionFields {
  text: string;
  imageFile: string;
}

/** Einmalig beim Anlegen erfasst, damit der Rückschreib-Effekt sie NICHT reaktiv liest. */
export interface CharacterFormCarry {
  passivePerception: string;
  totalWeight: string;
  /** VOR der Ableitung aus `classes` — Grundlage der Altformat-Umstellung. */
  legacyClassLevel: string;
  /** Leer, aber vorhanden: zurückschreiben statt weglassen, sonst wirkt der Charakter beim Öffnen geändert. */
  hadCombatAdjustments: boolean;
}

// `uid` ist Identität, kein Formularfeld — stünde es hier, schriebe jeder Tastendruck
// die Identität des Charakters mit dem Formularzustand über. `features` und `pinnedFeatures`
// gehören der Merkmals-Seitenleiste, aus demselben Grund wie bei `formDraftPatch`; Verbrauch,
// Todesrettungswürfe und Sitzungsnotizen gehören der Karte.
export type CharacterFormPatch =
  Omit<Character, 'uid' | 'features' | 'pinnedFeatures' | 'resourcesSpent' | 'deathSaves' | 'sessionNotes' | '_version' | '_importedFrom' | '_importedAt'>
  & { portraitFile: string | undefined; figureFile: string | undefined; presentation: Presentation | undefined };

export const mod = (score: number) => Math.floor((score - 10) / 2);

/** Wirksam, nicht aus dem Grundwert: `effects` sind die wirkenden Gegenstände der Formular-Inventarliste. */
export const abilityMods = (f: CharacterFormFields, effects: readonly WornAbilityEffect[]): AbilityScores =>
  effectiveMods(f.abilities, effects);

export function attackContext(
  f: CharacterFormFields,
  effects: readonly WornAbilityEffect[],
  declared?: DeclaredAttackEffects,
  spellOf?: SpellAttackContext['spellOf'],
): AttackCalcContext {
  const m = abilityMods(f, effects);
  return {
    mods: m, proficiencyBonus: effectiveProficiencyBonus(f), declared,
    ...(spellOf ? { spells: { spellOf, characterLevel: totalLevel(f.classes) || 1 } } : {}),
  };
}

export function computeSkills(
  f: CharacterFormFields,
  effects: readonly WornAbilityEffect[],
  checks: readonly CheckSource[] = [],
): Character['skills'] {
  const skills: Character['skills'] = {};
  for (const def of SKILL_DEFS) skills[def.key] = { value: 0, ...f.skillFlags[def.key] };
  return skillValues({ skills, alleskoenner: f.alleskoenner }, checks, {
    mods: abilityMods(f, effects), profBonus: effectiveProficiencyBonus(f),
  });
}

/**
 * Ein Altdaten-Wert steht nicht zwingend in der Liste und kommt deshalb vorne dazu — sonst
 * zeigt das Select ihn nicht und die erste Auswahl verwürfe ihn stillschweigend.
 */
export const withCurrent = (options: readonly string[], current: string): readonly string[] =>
  current.trim() && !options.includes(current) ? [current, ...options] : options;

/** Alphabetisch für Listen ohne fachliche Ordnung; der Altdaten-Wert bleibt trotzdem vorne. */
export const withCurrentSorted = (options: readonly string[], current: string): readonly string[] =>
  withCurrent([...options].sort((a, b) => a.localeCompare(b, 'de')), current);

/** Vorgabewerte als Reihenfolge- UND Typquelle; Lücken im Bestand fallen darauf zurück. */
function withDefaults<T extends object>(base: T, given: Partial<T> | undefined): T {
  const out = { ...base };
  for (const key of Object.keys(base) as (keyof T)[]) {
    const value = given?.[key];
    if (value !== undefined && value !== null) out[key] = value as T[keyof T];
  }
  return out;
}

/** `individualWeapons` ist die eine Liste darin — ein Spread allein teilte sie mit dem Draft. */
const copyProficiencies = (p: ProficiencyFlags): ProficiencyFlags =>
  ({ ...p, individualWeapons: [...p.individualWeapons] });

const copyDefense = (d: ManualDefense): ManualDefense => ({
  labelDe: d.labelDe,
  resistances: [...d.resistances],
  immunities: [...d.immunities],
  conditionImmunities: [...d.conditionImmunities],
});
const isBlankDefense = (d: ManualDefense): boolean =>
  !d.labelDe.trim() && !d.resistances.length && !d.immunities.length && !d.conditionImmunities.length;

const copyAdjustment = (a: ResourceAdjustment): ResourceAdjustment => ({ ...a, target: { ...a.target } });

const copyCombatAdjustments = (a: CombatAdjustments | undefined): CombatAdjustments => {
  const out = emptyCombatAdjustments();
  for (const stat of COMBAT_STATS) out[stat] = (a?.[stat] ?? []).map((x) => ({ ...x }));
  return out;
};

const combatAdjustmentsForSave = (a: CombatAdjustments, hadField: boolean): CombatAdjustments | undefined =>
  hadField || COMBAT_STATS.some((stat) => a[stat].length) ? copyCombatAdjustments(a) : undefined;

export function initialFormFields(character: Character): CharacterFormFields {
  return {
    name: character.name ?? '',
    // Tief kopieren: sonst teilt das Formular die Instanz mit dem Draft und schreibt am
    // Rückschreib-Effekt vorbei.
    classes: (character.classes ?? []).map((c) => ({ ...c })),
    playerName: character.playerName ?? '',
    backgroundRef: { ...(character.backgroundRef ?? { sourceKey: '', name: '' }) },
    background: character.background ?? '',
    species: { ...(character.species ?? { sourceKey: '', name: '' }) },
    race: character.race ?? '',
    xp: character.xp ?? '',
    abilities: { ...character.abilities },
    ac: character.ac ?? '',
    initiative: character.initiative ?? '',
    speed: character.speed ?? '',
    hpMax: character.hpMax ?? '',
    hpCurrent: character.hpCurrent ?? '',
    hpTemp: character.hpTemp ?? '',
    heroicInspiration: character.heroicInspiration ?? false,
    exhaustion: character.exhaustion ?? 0,
    proficiencyBonus: character.proficiencyBonus ?? null,
    hitDice: character.hitDice ?? '',
    hitDiceSpent: { ...character.hitDiceSpent },
    hpDiceTotal: character.hpDiceTotal ?? null,
    combatAdjustments: copyCombatAdjustments(character.combatAdjustments),
    saveProfs: { ...character.saveProfs },
    skillFlags: Object.fromEntries(SKILL_DEFS.map((s) => [s.key, {
      prof: character.skills[s.key]?.prof ?? false,
      exp: character.skills[s.key]?.exp ?? false,
    }])),
    attacks: character.attacks.map((a) => ({
      ...a,
      ...(a.modifiers ? { modifiers: a.modifiers.map((m) => ({ ...m })) } : {}),
    })),
    classFeatures: character.classFeatures ?? '',
    traits: character.traits ?? '',
    ideals: character.ideals ?? '',
    bonds: character.bonds ?? '',
    flaws: character.flaws ?? '',
    languages: [...character.languages],
    tools: [...character.tools],
    alleskoenner: character.alleskoenner ?? false,
    currency: { ...character.currency },
    inventory: character.inventory.map((i) => ({ ...i })),
    inventoryNotes: character.inventoryNotes ?? '',
    spellcasting: character.spellcasting ? cloneSpellcasting(character.spellcasting) : emptySpellcasting(),
    resourceAdjustments: (character.resourceAdjustments ?? []).map(copyAdjustment),
    personal: withDefaults(emptyPersonal(), character.personal),
    proficiencies: copyProficiencies(withDefaults(emptyProficiencies(), character.proficiencies)),
    masteries: [...(character.masteries ?? [])],
    attackRiderSpells: [...(character.attackRiderSpells ?? [])],
    manualDefenses: (character.manualDefenses ?? []).map(copyDefense),
    optionPicks: (character.optionPicks ?? []).map((p) => ({ ...p })),
    portraitFile: character.portraitFile ?? '',
    figureFile: character.figureFile ?? '',
    presentation: character.presentation ?? '',
    companion: {
      text: character.companion?.text ?? '',
      imageFile: character.companion?.imageFile ?? '',
    },
  };
}

export function initialFormCarry(character: Character): CharacterFormCarry {
  return {
    passivePerception: character.passivePerception,
    totalWeight: character.totalWeight,
    legacyClassLevel: character.classLevel ?? '',
    hadCombatAdjustments: character.combatAdjustments !== undefined,
  };
}

/**
 * Schlüssel-Reihenfolge wie im Zod-Schema, sonst wirkt ein frisch geladener Charakter dirty.
 * `features` und `pinnedFeatures` fehlen bewusst: stünden sie hier, überschriebe der nächste
 * Tastendruck jede in der Merkmals-Seitenleiste getroffene Wahl.
 */
export function formDraftPatch(
  f: CharacterFormFields,
  carry: CharacterFormCarry,
  effects: readonly WornAbilityEffect[],
  declared?: DeclaredAttackEffects,
  checks: readonly CheckSource[] = [],
  spellOf?: SpellAttackContext['spellOf'],
): CharacterFormPatch {
  const mods = abilityMods(f, effects);
  const ctx = attackContext(f, effects, declared, spellOf);
  // `classes` ist Source-of-Truth, `classLevel` nur der abgeleitete Anzeige-String.
  const cleanedClasses = f.classes.filter((c) => c.name.trim() !== '').map((c) => ({ ...c }));
  return {
    name: f.name,
    classes: cleanedClasses,
    classLevel: formatClassLevel(cleanedClasses),
    playerName: f.playerName,
    backgroundRef: { ...f.backgroundRef },
    background: f.background,
    species: { ...f.species },
    race: f.race,
    xp: f.xp,
    abilities: { ...f.abilities },
    mods,
    ac: f.ac,
    initiative: f.initiative,
    speed: f.speed,
    hpMax: f.hpMax,
    hpCurrent: f.hpCurrent,
    hpTemp: f.hpTemp,
    heroicInspiration: f.heroicInspiration,
    exhaustion: f.exhaustion,
    proficiencyBonus: f.proficiencyBonus ?? undefined,
    passivePerception: carry.passivePerception,
    hitDice: f.hitDice,
    hitDiceSpent: Object.keys(f.hitDiceSpent).length ? { ...f.hitDiceSpent } : undefined,
    hpDiceTotal: f.hpDiceTotal ?? undefined,
    combatAdjustments: combatAdjustmentsForSave(f.combatAdjustments, carry.hadCombatAdjustments),
    saveProfs: { ...f.saveProfs },
    skills: computeSkills(f, effects, checks),
    attacks: f.attacks.filter((a) => a.name.trim() !== '').map((a) => attackForSave(a, ctx)),
    classFeatures: f.classFeatures,
    traits: f.traits,
    ideals: f.ideals,
    bonds: f.bonds,
    flaws: f.flaws,
    languages: [...f.languages],
    tools: [...f.tools],
    alleskoenner: f.alleskoenner,
    currency: { ...f.currency },
    inventory: f.inventory
      .filter((i) => i.name.trim() !== '')
      .map((i) => {
        const key = i.sourceKey?.trim();
        return {
          name: i.name,
          ...(key ? { sourceKey: key } : {}),
          count: i.count,
          weight: i.weight,
          ...(i.equipped ? { equipped: true } : {}),
          ...(i.attuned ? { attuned: true } : {}),
          ...(i.equipped && i.slot ? { slot: i.slot } : {}),
          ...(i.printCard ? { printCard: true } : {}),
          ...(i.resistance ? { resistance: i.resistance } : {}),
          ...(i.option ? { option: i.option } : {}),
          ...(i.rolled && Object.keys(i.rolled).length ? { rolled: { ...i.rolled } } : {}),
        };
      }),
    inventoryNotes: f.inventoryNotes,
    // Die Gesamtlast rechnet `inventoryWeight` live; das gespeicherte Feld ist Alt-Ballast.
    totalWeight: carry.totalWeight,
    spellcasting: pruneSpellcasting(f.spellcasting),
    resourceAdjustments: f.resourceAdjustments.length ? f.resourceAdjustments.map(copyAdjustment) : undefined,
    // `spells` steht bewusst nicht hier: die Altform gehört dem Draft, bis der Umzug
    // (`spellsFix`) sie übernommen hat — ein Speichern davor verlöre ihre Zauber.
    personal: { ...f.personal },
    proficiencies: copyProficiencies(f.proficiencies),
    masteries: [...f.masteries],
    attackRiderSpells: [...f.attackRiderSpells],
    manualDefenses: f.manualDefenses.filter((d) => !isBlankDefense(d)).map(copyDefense),
    optionPicks: f.optionPicks.map((p) => ({ ...p })),
    portraitFile: f.portraitFile || undefined,
    figureFile: f.figureFile || undefined,
    presentation: f.presentation || undefined,
    companion: companionForSave(f.companion),
  };
}

const companionForSave = (c: CompanionFields): Character['companion'] =>
  c.text.trim() || c.imageFile
    ? { text: c.text, ...(c.imageFile ? { imageFile: c.imageFile } : {}) }
    : undefined;
