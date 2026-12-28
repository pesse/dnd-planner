/** Die RK-Herleitung zum aktuellen Stand — Editor (Formularstand) und Bogen (Draft) lesen dasselbe. */
import { abilityRecordOf, type AbilityKey } from '../schemas/abilities';
import type { Character } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { mod } from '../schemas/abilities';
import { armorClassDerivation, armorClassForms, armorClassSituational, armorClassSources, type ArmorClassForm, type ArmorClassFeature } from '../domain/derived/armorClass';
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
): { readonly html: string; readonly total: number | null; readonly forms: ArmorClassForm[]; readonly situational: { labelDe: string; line: string }[] } {
  const result = $derived.by(() => {
    const c = input();
    const ctx = rules();
    const owned = features();
    if (!c || !owned || !ctx) return null;
    const resolved = abilities();
    const mods = abilityRecordOf((k) => mod(resolved[k].score));
    const worn = wornItemsIn(ctx.items, c.inventory ?? []);
    const sources = armorClassSources(worn, owned);
    const derivation = armorClassDerivation({
      ac: c.ac,
      worn,
      idle: idleItemsIn(ctx.items, c.inventory ?? []),
      features: owned,
      mods,
      adjustments: c.combatAdjustments?.ac,
    });
    return { derivation, forms: armorClassForms(sources, mods), situational: armorClassSituational(sources) };
  });
  const html = $derived(result ? acTip(result.derivation) : '');
  return {
    get html() { return html; },
    /** null, solange Regelstand und Merkmale laden. */
    get total() { return result?.derivation.total ?? null; },
    get forms() { return result?.forms ?? []; },
    get situational() { return result?.situational ?? []; },
  };
}
