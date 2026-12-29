/**
 * Alles, was der Bogen aus einem Charakter herleitet. Karte, Druck und Tisch-Block zeigen nur an,
 * was hier steht: eine neue Regel wird hier verdrahtet, sonst fehlt sie in einer der Ansichten.
 */
import { abilityRecordOf, mod, type AbilityKey, type AbilityScores } from '../schemas/abilities';
import type { Character, CharacterInventoryEntry } from '../schemas/characterSchema';
import { totalLevel } from '../schemas/classLevelText';
import { SKILL_DEFS } from '../schemas/skills';
import type { WeaponMastery } from '../schemas/vocabulary';
import { declaredSpeed } from '../domain/core/characterProperties';
import { effectiveProficiencyBonus } from '../domain/core/classProgression';
import { idleItemsIn, wornItemsIn } from '../domain/core/wornItems';
import { optionPoolOffers, type OptionPoolOffer } from '../domain/declaration/optionPool';
import { checkSources, conditionalCheckNotes, skillCheckEffects, type CheckNote, type CheckSource, type SkillCheckEffects } from '../domain/derived/abilityChecks';
import { armorClassDerivation, armorClassForms, armorClassSituational, armorClassSources, type ArmorClassDerivation, type ArmorClassForm } from '../domain/derived/armorClass';
import { attackCountOf, attackFootnoteLines, declaredAttackEffects, ownWeaponNotes, type AttackFootnote } from '../domain/derived/attackEffects';
import { characterAuras, type CharacterAura } from '../domain/derived/auras';
import { characterClassValues, type ClassValues } from '../domain/derived/classValues';
import { combatFallbacks, withCombatFallbacks, type CombatFallbacks } from '../domain/derived/combatFallbacks';
import { characterDefenses, type CharacterDefense } from '../domain/derived/defenses';
import { resolveScore, wornAbilityEffects, type AbilityResolution } from '../domain/derived/effectiveAbilities';
import { hpDerivation, type HpDerivation } from '../domain/derived/hitPointDerivation';
import { hpBasisOf, hpLibraryParts, hpMaxTotal, ownedGrantFeatures } from '../domain/derived/hitPoints';
import { deathSaveAdvantage, savingThrowDerivations, savingThrowNotes, savingThrowSources, type SavingThrowDerivation, type SavingThrowNote } from '../domain/derived/savingThrows';
import { buildItemIndex, displayName, matchItem, type ItemIndex, type ItemInfo } from '../domain/items';
import type { ResolvedResource } from '../domain/resources/resolve';
import type { RulesContext } from '../domain/rulesContext';
import { buildSpellIndex, type SpellIndex } from '../domain/spells';
import { groupedSpellcasting, type GroupedSpellcasting } from '../domain/spellcasting/grouped';
import { spellcastingOf, type LoadedSpellcasting } from '../domain/spellcasting/project';
import { formatDamageDice } from '../utils/dice';
import { formatKg, lineWeightKg } from '../utils/inventoryWeight';
import { normName } from '../utils/text';
import { computeAttackBonus, computeAttackDamage } from './attackCalc';
import type { AttackCalcContext } from './attackContext';
import { attackOriginOf, type AttackOrigin } from './attackOrigin';
import { looseSpellBox, type LooseSpellBox } from './looseSpells';
import { characterMovement, type MovementLine } from './movement';
import { spellAttackSourceOf, spellRiderSources } from './spellAttacks';
import { coversWeapon, weaponNameSet } from './weaponProficiency';

export interface SheetAttack {
  name: string;
  /** Nur, wenn der Charakter die Waffe beherrscht. */
  mastery: WeaponMastery | undefined;
  origin: AttackOrigin | null;
  bonus: string;
  count: ReturnType<typeof attackCountOf>;
  damage: string;
  type: string;
  range: string;
  note: string;
  /** Was nur diese Waffe kann, als Zeilen unter dem Namen. */
  effects: AttackFootnote[];
}

export interface SheetSkill {
  key: string;
  label: string;
  /** Fehlt bei Schlüsseln aus Fremd- und Altbestand, die das Vokabular nicht kennt. */
  attr: AbilityKey | undefined;
  value: number;
  prof: boolean;
  exp: boolean;
  effects: SkillCheckEffects;
}

export interface SheetItem {
  line: CharacterInventoryEntry;
  lib: ItemInfo | undefined;
  name: string;
  count: string;
  /** Das Gewicht der ganzen Zeile mit Einheit; leer, wenn nichts wiegt. */
  weight: string;
}

export interface CharacterSheetValues {
  /** Mit den gerechneten Kampfwerten, wo die Datei keinen Altwert führt. */
  character: Character;
  /** Wirksame Attribute samt Gegenständen; `character.abilities` ist der Grundwert. */
  abilities: Record<AbilityKey, AbilityResolution>;
  speed: string;
  skills: SheetSkill[];
  skillNotes: CheckNote[];
  checks: CheckSource[];
  saves: Record<AbilityKey, SavingThrowDerivation>;
  saveNotes: SavingThrowNote[];
  deathSaveAdvantage: string[];
  initiativeAdvantage: string[];
  acForms: ArmorClassForm[];
  /** „+2 gegen Fernkampf" — zählt nicht in die RK. */
  acSituational: { labelDe: string; line: string }[];
  attacks: SheetAttack[];
  attackNotes: AttackFootnote[];
  /** Namen, die die Bibliothek nicht kennt, bleiben stehen — der Bogen zeigte sonst weniger als die Datei. */
  masteries: { name: string; mastery: WeaponMastery | undefined }[];
  auras: CharacterAura[];
  defenses: CharacterDefense[];
  movement: MovementLine[];
  items: SheetItem[];
  /** null, solange der Regelstand lädt — oder wenn die Projektion scheitert. */
  spellcasting: LoadedSpellcasting | null;
  grouped: GroupedSpellcasting;
  looseSpells: LooseSpellBox | null;
  /** Vorräte mit Maximum — Einsätze, Punkte, Zauberplätze. */
  resources: ResolvedResource[];
  /** Die skalierenden Spalten: Rauschschaden, Hinterhältiger Angriff, Kampfkunst. */
  classValues: ClassValues[];
  pools: OptionPoolOffer[];
  /** Woraus die Werte oben entstanden sind, für die Tooltips. */
  derivation: {
    combat: CombatFallbacks;
    hp: HpDerivation | null;
    ac: ArmorClassDerivation | null;
    attack: AttackCalcContext | null;
  };
}

const NO_ITEMS = buildItemIndex({});
const NO_SPELLS = buildSpellIndex([]);
const NO_CASTING: GroupedSpellcasting = { sources: [], resources: [], extra: [], issues: [], blocks: [] };

function tryOr<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

function sheetAttacks(c: Character, ctx: AttackCalcContext | null, items: ItemIndex): SheetAttack[] {
  const mastered = weaponNameSet(c.masteries ?? [], (n) => matchItem(items, { name: n }));
  return (c.attacks ?? []).map((a) => {
    const calc = a.auto ? ctx : null;
    const lib = matchItem(items, { name: a.name });
    return {
      name: a.name,
      mastery: lib?.mastery && coversWeapon(mastered, lib) ? lib.mastery : undefined,
      origin: attackOriginOf(a),
      bonus: calc ? computeAttackBonus(a, calc) : a.bonus,
      count: attackCountOf(a, ctx?.declared),
      // Handeingetragener Schaden steht oft als „1d8+2" in der Datei — der Bogen schreibt W.
      damage: calc ? computeAttackDamage(a, calc) : formatDamageDice(a.damage),
      type: a.type,
      range: a.range,
      note: (a.note ?? '').trim(),
      effects: ownWeaponNotes(a, ctx?.declared),
    };
  });
}

function sheetSkills(c: Character, checks: readonly CheckSource[], ctx: { mods: AbilityScores; profBonus: number }): SheetSkill[] {
  const known = new Set<string>(SKILL_DEFS.map((d) => d.key));
  return [
    ...SKILL_DEFS.map((d) => ({ key: d.key as string, label: d.label as string, attr: d.attr as AbilityKey | undefined, effects: skillCheckEffects(d, checks, ctx) })),
    ...Object.keys(c.skills).filter((key) => !known.has(key))
      .map((key) => ({ key, label: key, attr: undefined, effects: { rows: [], notes: [], advantage: false } })),
  ].map((s) => ({ ...s, ...(c.skills[s.key] ?? { value: 0, prof: false, exp: false }) }));
}

function sheetItems(inventory: readonly CharacterInventoryEntry[], items: ItemIndex): SheetItem[] {
  return inventory.map((line) => {
    const lib = matchItem(items, line);
    const linked = items.byKey.has(line.sourceKey?.trim() ?? '');
    const kg = lineWeightKg(line);
    const raw = line.weight?.trim() ?? '';
    return {
      line,
      lib,
      // Ohne Verknüpfung kann „Warhammer" auch eine Homebrew-Variante treffen — dann gilt, was eingetragen ist.
      name: lib && (linked || !items.ambiguous.has(normName(line.name))) ? displayName(lib) : line.name,
      count: line.count || '1',
      weight: kg > 0 ? `${formatKg(kg)} kg` : /^[0.,]*$/.test(raw) ? '' : raw,
    };
  });
}

const withMeters = (speed: string): string => (/^[\d.,]+$/.test(speed.trim()) ? `${speed.trim()} m` : speed.trim());

/** Ohne Regelstand stehen die Werte der Datei, und was nur aus der Bibliothek kommt, bleibt leer. */
export function characterSheetValues(
  c: Character,
  rules: RulesContext | null,
  spellIndex: SpellIndex = rules ? buildSpellIndex(rules.spells) : NO_SPELLS,
): CharacterSheetValues {
  const items = rules?.items ?? NO_ITEMS;
  const worn = wornItemsIn(items, c.inventory ?? []);
  const idle = idleItemsIn(items, c.inventory ?? []);
  const owned = rules && tryOr(() => ownedGrantFeatures(c, rules), null);
  const features = owned ?? [];
  const spellcasting = rules && tryOr(() => spellcastingOf(c, rules), null);
  const grouped = spellcasting ? groupedSpellcasting(spellcasting.state, spellcasting.lookup) : NO_CASTING;

  const abilityEffects = wornAbilityEffects(worn);
  const abilities = abilityRecordOf((k) => resolveScore(c.abilities[k], abilityEffects, k));
  const mods = abilityRecordOf((k) => mod(abilities[k].score));
  const profBonus = effectiveProficiencyBonus(c);

  const hpParts = rules && owned ? hpLibraryParts(c, rules) : null;
  const hpBasis = hpParts && hpBasisOf(c.classes, mods.con, hpParts);
  const ac = owned && armorClassDerivation({ ac: c.ac, worn, idle, features, mods, adjustments: c.combatAdjustments?.ac });
  const acSources = armorClassSources(worn, features);
  const combat = combatFallbacks({
    ...c,
    acTotal: ac && ac.total,
    hpTotal: hpBasis && hpMaxTotal(c, hpBasis),
    hitDice: hpParts?.hitDice,
    features: owned,
    mods,
  });
  const character = withCombatFallbacks(c, combat);

  const checks = checkSources(features);
  const auras = characterAuras(features, { mods, profBonus });
  const saveSources = owned ? savingThrowSources(worn, features, auras) : [];
  const spellRiders = spellcasting ? spellRiderSources(spellcasting.state, spellIndex, c.attackRiderSpells ?? []) : [];
  const attack: AttackCalcContext | null = owned && {
    mods,
    proficiencyBonus: profBonus,
    declared: declaredAttackEffects(items, c.inventory ?? [], features, spellRiders),
    spells: { spellOf: spellAttackSourceOf(spellIndex), characterLevel: totalLevel(c.classes ?? []) || 1 },
  };

  return {
    character,
    abilities,
    speed: withMeters(character.speed),
    skills: sheetSkills(character, checks, { mods, profBonus }),
    skillNotes: conditionalCheckNotes(checks),
    checks,
    saves: savingThrowDerivations({ mods, profBonus, saveProfs: c.saveProfs, sources: saveSources, idle: owned ? idle : [] }),
    saveNotes: savingThrowNotes(saveSources, mods, profBonus),
    deathSaveAdvantage: deathSaveAdvantage(saveSources),
    initiativeAdvantage: combat.initiativeAdvantage,
    acForms: owned ? armorClassForms(acSources, mods) : [],
    acSituational: armorClassSituational(acSources),
    attacks: sheetAttacks(character, attack, items),
    attackNotes: attackFootnoteLines(worn, features, spellRiders),
    masteries: (c.masteries ?? []).map((name) => ({ name, mastery: matchItem(items, { name })?.mastery })),
    auras,
    defenses: owned ? characterDefenses(features, profBonus, worn, c.manualDefenses) : [],
    movement: owned ? characterMovement(features, declaredSpeed(features)?.feet ?? null) : [],
    items: sheetItems(c.inventory ?? [], items),
    spellcasting,
    grouped,
    looseSpells: spellcasting && looseSpellBox(spellcasting, grouped, spellIndex),
    resources: grouped.resources,
    classValues: rules ? characterClassValues(c, rules) : [],
    pools: rules ? optionPoolOffers(c, rules).filter((p) => p.allowance > 0) : [],
    derivation: {
      combat,
      hp: hpBasis && hpParts && hpDerivation(c, hpBasis, abilities.con, hpParts.sources),
      ac,
      attack,
    },
  };
}
