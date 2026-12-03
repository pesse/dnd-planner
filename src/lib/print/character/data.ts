/**
 * Das eine Bündel, aus dem der Bogen gebaut wird. Nur hier wird geladen — jeder Renderer
 * darunter ist synchron, damit ein Häkchen im Vorschau-Dialog kein Nachladen auslöst. Einzige
 * Ausnahme sind die Volltext-Karten: die messen im DOM und kommen erst beim Anhaken dazu.
 */
import { armorClassForms, armorClassSituational, armorClassSources } from '$lib/domain/derived/armorClass';
import type { Character } from '$lib/schemas/characterSchema';
import { resolveCharacterFeatures } from '$lib/domain/derived/characterFeatures';
import { spellcastingOf, type LoadedSpellcasting } from '$lib/domain/spellcasting/project';
import { groupedSpellcasting } from '$lib/domain/spellcasting/grouped';
import { masteryOffer, type MasteryOffer } from '$lib/services/weaponMastery';
import { optionPoolOffers } from '$lib/domain/declaration/optionPool';
import { effectiveProficiencyBonus } from '$lib/domain/core/classProgression';
import { characterClassValues } from '$lib/domain/derived/classValues';
import { resolveResources } from '$lib/domain/resources/resolve';
import { computeAttackBonus, computeAttackDamage } from '$lib/services/attackCalc';
import {
  attackCountOf,
  attackFootnoteLines,
  characterAttackEffects,
  ownWeaponNotes,
  type DeclaredAttackEffects,
} from '$lib/domain/derived/attackEffects';
import { attackOriginOf } from '$lib/services/attackOrigin';
import { checkSources, conditionalCheckNotes, skillCheckEffects } from '$lib/domain/derived/abilityChecks';
import { abilityRecordOf, type AbilityScores, mod } from '$lib/schemas/abilities';
import { SKILL_DEFS } from '$lib/schemas/skills';
import { characterAuras } from '$lib/domain/derived/auras';
import { characterDefenses } from '$lib/domain/derived/defenses';
import { characterMovement } from '$lib/services/movement';
import { declaredSpeed } from '$lib/domain/core/characterProperties';
import {
  deathSaveAdvantage,
  savingThrowInputs,
  savingThrowDerivations,
  savingThrowNotes,
  savingThrowSources,
} from '$lib/domain/derived/savingThrows';
import { effectiveScores, inventoryAbilityEffects } from '$lib/domain/derived/effectiveAbilities';
import { combatFallbacksFrom, withCombatFallbacks } from '$lib/domain/derived/combatFallbacks';
import { hpLibraryParts } from '$lib/domain/derived/hitPoints';
import { cardItemInfos } from './pages/itemCards';
import { loadPrintFigure } from './pages/figure';
import type { PrintImage, CharacterPrintData } from './pages/types';
import { formatDamageDice } from '$lib/utils/dice';
import { buildSpellIndex } from '$lib/domain/spells';
import { spellAttackSourceOf, spellRiderSources } from '$lib/services/spellAttacks';
import type { SpellAttackContext } from '$lib/services/attackContext';
import { totalLevel } from '$lib/schemas/classLevelText';
import { type PrintAttack } from './pages/types';
import type { RulesContext } from '$lib/domain/rulesContext';
import { loadRulesContext } from '$lib/libraries/loadRulesContext';

export interface PrintDataInput {
  character: Character;
  portraitUrl?: string;
  companionImageUrl?: string;
  figureUrl?: string;
  freetext?: string;
  images?: PrintImage[];
  /** Derselbe Resolver, der die Meisterschaft auf dem Bildschirm-Bogen zeichnet. */
  masteryOf?: (attackName: string) => string | undefined;
  /** Schon geladen (CharacterSheet hält es); sonst wird nachgeladen. */
  loaded?: LoadedSpellcasting | null;
  /** Der Regelstand des Bogens, damit Druck und Bildschirm dieselben Werte zeigen; sonst wird geladen. */
  rules?: RulesContext | null;
}

/** Ein Fehlschlag darf den Bogen nicht verhindern — er druckt dann weniger. */
const safe = <T>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);

function tryOr<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

function printAttacks(
  c: Character,
  mods: AbilityScores,
  declared: DeclaredAttackEffects | undefined,
  spells: SpellAttackContext | undefined,
  masteryOf?: (name: string) => string | undefined,
): PrintAttack[] {
  const ctx = { mods, proficiencyBonus: effectiveProficiencyBonus(c), declared, spells };
  return (c.attacks ?? []).map((a) => {
    const mastery = masteryOf?.(a.name);
    const count = attackCountOf(a, declared);
    const bonus = a.auto ? computeAttackBonus(a, ctx) : a.bonus;
    return {
      origin: attackOriginOf(a),
      name: mastery ? `${a.name} (${mastery})` : a.name,
      bonus: count ? `${bonus} (${count.count}×)` : bonus,
      // Handeingetragener Schaden steht oft als „1d8+2" in der Datei — der Bogen schreibt W.
      damage: a.auto ? computeAttackDamage(a, ctx) : formatDamageDice(a.damage),
      type: a.type,
      range: a.range,
      note: (a.note ?? '').trim(),
      effects: ownWeaponNotes(a, declared),
    };
  });
}

export async function loadCharacterPrintData(input: PrintDataInput): Promise<CharacterPrintData> {
  const c = input.character;
  const rules = input.rules ?? (await loadRulesContext());
  const [mastery, figure] = await Promise.all([
    safe(masteryOffer(c), { allowance: 0, className: '', meleeOnly: false, weapons: [] } as MasteryOffer),
    safe(loadPrintFigure(c, rules.items, input.figureUrl), null),
  ]);
  const loaded = input.loaded ?? tryOr(() => spellcastingOf(c, rules), null);
  const spellIndex = buildSpellIndex(rules.spells);
  // Zusatzwürfel aus Zaubern hängen am Zauberwirken — erst danach stehen die Angriffseffekte.
  const spellRiders = loaded ? spellRiderSources(loaded.state, spellIndex, c.attackRiderSpells ?? []) : [];
  const features = resolveCharacterFeatures(c, rules);
  const pools = optionPoolOffers(c, rules);
  const values = characterClassValues(c, rules);
  const cardItems = cardItemInfos(c, rules.items);
  const abilityEffects = inventoryAbilityEffects(c.inventory ?? [], rules);
  const declared = characterAttackEffects(c, rules, spellRiders);
  const saveInputs = savingThrowInputs(c, rules);
  const hpParts = hpLibraryParts(c, rules);

  // Die Vorräte kommen aus demselben Lauf wie die Zauber: ein zweites `resolveResources` liefe
  // ein zweites Mal durch Klassen, Talente und Gegenstandsbibliothek.
  const grouped = loaded
    ? groupedSpellcasting(loaded.state, loaded.lookup)
    : { sources: [], resources: [], extra: [], issues: [], blocks: [] };

  const scores = effectiveScores(c.abilities, abilityEffects);
  const fallbacks = combatFallbacksFrom(c, saveInputs, scores, hpParts);
  const shown = withCombatFallbacks(c, fallbacks);
  const mods = abilityRecordOf((k) => mod(scores[k]));
  const auras = characterAuras(saveInputs.features, { mods, profBonus: effectiveProficiencyBonus(c) });
  const checks = checkSources(saveInputs.features);
  const saveSources = savingThrowSources(saveInputs.worn, saveInputs.features, auras);
  const saves = savingThrowDerivations({
    mods,
    profBonus: effectiveProficiencyBonus(c),
    saveProfs: c.saveProfs,
    sources: saveSources,
  });

  const acSources = armorClassSources(saveInputs.worn, saveInputs.features);
  return {
    character: shown,
    initiativeAdvantage: fallbacks.initiativeAdvantage.length > 0,
    deathSaveAdvantage: deathSaveAdvantage(saveSources).length > 0,
    attackNotes: attackFootnoteLines(saveInputs.worn, saveInputs.features, spellRiders),
    skillAdvantage: SKILL_DEFS
      .filter((def) => skillCheckEffects(def, checks, { mods, profBonus: effectiveProficiencyBonus(c) }).advantage)
      .map((def) => def.key),
    skillNotes: conditionalCheckNotes(checks),
    scores,
    portraitUrl: input.portraitUrl ?? '',
    companionImageUrl: input.companionImageUrl ?? '',
    freetext: input.freetext ?? '',
    attacks: printAttacks(shown, mods, declared,
      { spellOf: spellAttackSourceOf(spellIndex), characterLevel: totalLevel(c.classes ?? []) || 1 }, input.masteryOf),
    saves,
    saveNotes: savingThrowNotes(saveSources, mods, effectiveProficiencyBonus(c)),
    acForms: armorClassForms(acSources, mods),
    acSituational: armorClassSituational(acSources).map((b) => b.line),
    auras,
    defenses: characterDefenses(saveInputs.features, effectiveProficiencyBonus(c), saveInputs.worn, c.manualDefenses),
    movement: characterMovement(saveInputs.features, declaredSpeed(saveInputs.features)?.feet ?? null),
    features,
    grouped,
    mastery,
    pools: pools.filter((p) => p.allowance > 0),
    resources: grouped.resources,
    values,
    cardItems,
    figure,
    images: input.images ?? [],
    spellCards: '',
    itemCards: '',
  };
}
