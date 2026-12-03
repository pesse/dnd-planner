/** Die Merkmale des aktuellen Stands, gerechnet gegen den Regelstand der Ansicht. */
import type { RulesContext } from '../domain/rulesContext';
import { ownedGrantFeatures, type OwnedGrantFeature, type OwnedLinks as Links } from '../domain/derived/hitPoints';

export interface OwnedGrantFeatures {
  /** null, solange der Regelstand lädt — oder wenn die Auflösung scheitert. */
  readonly current: OwnedGrantFeature[] | null;
  readonly failed: boolean;
}

export function createOwnedGrantFeatures(input: () => Links | null, rules: () => RulesContext | null): OwnedGrantFeatures {
  const result = $derived.by(() => {
    const c = input();
    const ctx = rules();
    if (!c || !ctx) return { current: null, failed: false };
    try {
      return { current: ownedGrantFeatures(c, ctx), failed: false };
    } catch {
      return { current: null, failed: true };
    }
  });
  return {
    get current() { return result.current; },
    get failed() { return result.failed; },
  };
}
