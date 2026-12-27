/** Die TP-Quellen neben den Würfeln, getrennt nach Bestand und Zugewinn dieses Aufstiegs. */
import type { RulesContext } from '../../domain/rulesContext';
import type { Character } from '../../schemas/characterSchema';
import { maxDiceTotal, ownedGrantFeatures } from '../../domain/derived/hitPoints';
import { hpPerLevelSources, type PerLevelFeature } from '../../domain/derived/perLevelEffects';
import type { HpPerLevelSource } from './runState';

export interface HpSources {
  sources: HpPerLevelSource[];
  /** Höchste Würfelsumme der Klassenstufen VOR dem Aufstieg. */
  maxDiceBefore: number | undefined;
}

/**
 * Über den GESAMTEN Merkmalsbestand, nicht nur den neuen: `grants.perLevel` wirkt rückwirkend
 * auf alle Stufen. `owned` trennt, was die bisherigen Stufen schon abdeckt.
 */
export function hpSourcesOf(character: Character, rules: RulesContext, gained: readonly PerLevelFeature[]): HpSources {
  try {
    const owned = ownedGrantFeatures(character, rules);
    const ownedIds = new Set(hpPerLevelSources(owned).map((s) => s.sourceKey || s.feature));
    return {
      sources: hpPerLevelSources([...owned, ...gained]).map((s) => ({ ...s, owned: ownedIds.has(s.sourceKey || s.feature) })),
      maxDiceBefore: maxDiceTotal(character.classes, rules),
    };
  } catch {
    return { sources: [], maxDiceBefore: undefined };
  }
}
