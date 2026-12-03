/**
 * Setzt den `RulesContext` aus den memoisierten Bibliotheken zusammen. Kein eigener Cache:
 * jede Teilbibliothek verwirft sich selbst, der nächste Aufruf sieht also immer den
 * aktuellen Stand.
 */
import type { RulesContext } from '../domain/rulesContext';
import { getAllProgressions } from './classLibrary';
import { getAllSpecies } from './speciesLibrary';
import { getAllBackgrounds } from './backgroundsLibrary';
import { getFeats } from './featsLibrary';
import { getItemIndex } from './itemLibrary';

export async function loadRulesContext(): Promise<RulesContext> {
  const [classes, species, backgrounds, feats, items] = await Promise.all([
    getAllProgressions(),
    getAllSpecies(),
    getAllBackgrounds(),
    getFeats(),
    getItemIndex(),
  ]);
  return { classes, species, backgrounds, feats, items };
}
