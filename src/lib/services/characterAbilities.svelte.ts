/** Wirksame Attribute zum aktuellen Inventar — Editor (Formularstand) und Bogen (Draft) lesen dasselbe. */
import { abilityRecordOf, type AbilityKey, type AbilityScores } from '../schemas/abilities';
import type { CharacterInventoryEntry } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { resolveScore, wornAbilityEffects, type AbilityResolution, type WornAbilityEffect } from '../domain/derived/effectiveAbilities';
import { wornItemsIn } from '../domain/core/wornItems';

export interface CharacterAbilities {
  /** null, solange der Regelstand lädt. */
  readonly loadedEffects: readonly WornAbilityEffect[] | null;
  readonly effects: readonly WornAbilityEffect[];
  readonly resolved: Record<AbilityKey, AbilityResolution>;
}

export function createCharacterAbilities(
  input: () => { abilities: AbilityScores; inventory: CharacterInventoryEntry[] } | null,
  rules: () => Pick<RulesContext, 'items'> | null,
): CharacterAbilities {
  const loadedEffects = $derived.by(() => {
    const c = input();
    const ctx = rules();
    return ctx && c ? wornAbilityEffects(wornItemsIn(ctx.items, c.inventory)) : null;
  });
  const effects = $derived(loadedEffects ?? []);
  const resolved = $derived.by(() => {
    const base = input()?.abilities;
    return abilityRecordOf((k) => resolveScore(base?.[k] ?? 10, effects, k));
  });
  return {
    get loadedEffects() { return loadedEffects; },
    get effects() { return effects; },
    get resolved() { return resolved; },
  };
}
