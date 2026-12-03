/** Die RK-Herleitung zum aktuellen Stand — Editor (Formularstand) und Bogen (Draft) lesen dasselbe. */
import { abilityRecordOf, type AbilityKey } from '../schemas/abilities';
import type { Character } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { mod } from '../schemas/abilities';
import { armorClassDerivation, type ArmorClassFeature } from '../domain/derived/armorClass';
import { acTip } from './characterSheetTips';
import type { AbilityResolution } from '../domain/derived/effectiveAbilities';
import { idleItemsIn, wornItemsIn } from '../domain/core/wornItems';

type AcInput = Pick<Character, 'ac' | 'inventory' | 'combatAdjustments'>;

export function createArmorClassTip(
  input: () => AcInput | null,
  rules: () => Pick<RulesContext, 'items'> | null,
  abilities: () => Record<AbilityKey, AbilityResolution>,
  /** `createOwnedGrantFeatures`; null, solange sie laden. */
  features: () => readonly ArmorClassFeature[] | null,
): { readonly html: string; readonly total: number | null } {
  const derivation = $derived.by(() => {
    const c = input();
    const ctx = rules();
    const owned = features();
    if (!c || !owned || !ctx) return null;
    const resolved = abilities();
    return armorClassDerivation({
      ac: c.ac,
      worn: wornItemsIn(ctx.items, c.inventory ?? []),
      idle: idleItemsIn(ctx.items, c.inventory ?? []),
      features: owned,
      mods: abilityRecordOf((k) => mod(resolved[k].score)),
      adjustments: c.combatAdjustments?.ac,
    });
  });
  const html = $derived(derivation ? acTip(derivation) : '');
  return {
    get html() { return html; },
    /** null, solange Regelstand und Merkmale laden. */
    get total() { return derivation?.total ?? null; },
  };
}
