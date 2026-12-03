/** Rettungswürfe und Auren zum aktuellen Stand; bis Regelstand und Merkmale geladen sind, ohne deklarierte Zuschläge. */
import { abilityRecordOf, type AbilityKey } from '../schemas/abilities';
import type { Character } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { mod } from '../schemas/abilities';
import { characterAuras, type CharacterAura } from '../domain/derived/auras';
import { effectiveProficiencyBonus } from '../domain/core/classProgression';
import type { AbilityResolution } from '../domain/derived/effectiveAbilities';
import type { OwnedGrantFeature } from '../domain/derived/hitPoints';
import { deathSaveAdvantage, savingThrowDerivations, savingThrowSources, type SavingThrowDerivation } from '../domain/derived/savingThrows';
import { idleItemsIn, wornItemsIn } from '../domain/core/wornItems';

type SaveInput = Pick<Character, 'saveProfs' | 'proficiencyBonus' | 'combatAdjustments' | 'classes' | 'inventory'>;

export function createSavingThrows(
  input: () => SaveInput | null,
  rules: () => Pick<RulesContext, 'items'> | null,
  abilities: () => Record<AbilityKey, AbilityResolution>,
  /** `createOwnedGrantFeatures`; null, solange sie laden. */
  features: () => readonly OwnedGrantFeature[] | null,
): {
  readonly saves: Record<AbilityKey, SavingThrowDerivation> | null;
  readonly auras: CharacterAura[];
  readonly deathSaveAdvantage: string[];
} {
  const result = $derived.by(() => {
    const c = input();
    if (!c) return { saves: null, auras: [], deathSaveAdvantage: [] };
    const resolved = abilities();
    const mods = abilityRecordOf((k) => mod(resolved[k].score));
    const ctx = rules();
    const owned = features();
    const auras = owned ? characterAuras(owned, { mods, profBonus: effectiveProficiencyBonus(c) }) : [];
    const sources = ctx && owned ? savingThrowSources(wornItemsIn(ctx.items, c.inventory ?? []), owned, auras) : [];
    const saves = savingThrowDerivations({
      mods,
      profBonus: effectiveProficiencyBonus(c),
      saveProfs: c.saveProfs,
      sources,
      idle: ctx && owned ? idleItemsIn(ctx.items, c.inventory ?? []) : [],
    });
    return { saves, auras, deathSaveAdvantage: deathSaveAdvantage(sources) };
  });
  return {
    get saves() { return result.saves; },
    get auras() { return result.auras; },
    get deathSaveAdvantage() { return result.deathSaveAdvantage; },
  };
}
