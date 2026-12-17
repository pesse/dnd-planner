/** KON, Stufe und TP-Boni zum aktuellen Stand — für `hitPointsFix` und die TP-Herleitung, in Editor und Bogen. */
import { mod } from '../schemas/abilities';
import type { RulesContext } from '../domain/rulesContext';
import type { AbilityResolution } from '../domain/derived/effectiveAbilities';
import { hpBasisOf, hpLibraryParts, type HpBasis, type OwnedLinks } from '../domain/derived/hitPoints';
import type { LeveledSource } from '../domain/derived/perLevelEffects';
import type { HitDieStock } from '../domain/derived/hitDice';

export interface CharacterHpBasis {
  /** null, solange der Regelstand lädt. */
  readonly current: HpBasis | null;
  readonly sources: LeveledSource[];
  readonly hitDice: HitDieStock[] | undefined;
}

export function createHpBasis(
  links: () => OwnedLinks,
  con: () => AbilityResolution,
  rules: () => RulesContext | null,
): CharacterHpBasis {
  const parts = $derived.by(() => {
    const ctx = rules();
    return ctx && hpLibraryParts(links(), ctx);
  });
  return {
    get current() {
      return parts && hpBasisOf(links().classes, mod(con().score), parts);
    },
    get sources() { return parts?.sources ?? []; },
    get hitDice() { return parts?.hitDice; },
  };
}
