/**
 * Setzt den `RulesContext` aus den memoisierten Bibliotheken zusammen. Jede Teilbibliothek
 * verwirft sich selbst; der Kontext ist nur so lange dasselbe Objekt, wie alle Teile es sind.
 */
import type { RulesContext } from '../domain/rulesContext';
import { getAllProgressions, getRejectedClasses } from './classLibrary';
import { getAllSpecies } from './speciesLibrary';
import { getAllBackgrounds } from './backgroundsLibrary';
import { getFeats } from './featsLibrary';
import { getItemIndex } from './itemLibrary';
import { getSpellLibrary } from './spellLibrary';

let last: RulesContext | null = null;

/** Gleiche Identität bei gleichen Teilen — daran hängen die Memos des Regelkerns (`walkCarriers`). */
export async function loadRulesContext(): Promise<RulesContext> {
  const [classes, rejectedClasses, species, backgrounds, feats, items, spells] = await Promise.all([
    getAllProgressions(),
    getRejectedClasses(),
    getAllSpecies(),
    getAllBackgrounds(),
    getFeats(),
    getItemIndex(),
    getSpellLibrary(),
  ]);
  const next = { classes, rejectedClasses, species, backgrounds, feats, items, spells };
  if (!last || (Object.keys(next) as (keyof RulesContext)[]).some((k) => last![k] !== next[k])) last = next;
  return last;
}
