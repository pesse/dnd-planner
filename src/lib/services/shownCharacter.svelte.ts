/** Ein Charakter mit gerechneten Kampfwerten, wie Bogen und Druck ihn zeigen — für Vorschauen. */
import type { Character } from '../schemas/characterSchema';
import type { RulesContext } from '../domain/rulesContext';
import { withShownCombatValues } from '../domain/derived/combatFallbacks';

export function createShownCharacter(
  source: () => Character | null,
  rules: () => RulesContext | null,
): { readonly current: Character | null } {
  const shown = $derived.by(() => {
    const c = source();
    const ctx = rules();
    if (!c || !ctx) return c;
    try {
      return withShownCombatValues(c, ctx);
    } catch {
      return c;
    }
  });
  return {
    /** Bis der Regelstand geladen ist, der Charakter selbst. */
    get current() { return shown; },
  };
}
