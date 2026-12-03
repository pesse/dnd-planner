/** Klassenwerte und Options-Pools des Bogens zum Regelstand der Ansicht. */
import type { Character } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { characterClassValues, type ClassValues } from '../domain/derived/classValues';
import { optionPoolOffers, type OptionPoolOffer } from '../domain/declaration/optionPool';

export function createClassSheetExtras(input: () => Pick<Character, 'classes'> | null, rules: () => RulesContext | null) {
  const values = $derived.by<ClassValues[]>(() => {
    const c = input();
    const ctx = rules();
    return c && ctx ? characterClassValues(c, ctx) : [];
  });
  const pools = $derived.by<OptionPoolOffer[]>(() => {
    const c = input();
    const ctx = rules();
    return c && ctx ? optionPoolOffers(c, ctx).filter((p) => p.allowance > 0) : [];
  });
  return {
    get values() { return values; },
    get pools() { return pools; },
  };
}
