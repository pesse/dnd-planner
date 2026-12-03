/** Lädt den Regelkontext und projiziert das Zauberwirken eines Charakters dagegen. */
import { loadRulesContext } from '$lib/libraries/loadRulesContext';
import type { Character } from '$lib/schemas/characterSchema';
import type { CharacterSpellcasting } from '$lib/schemas/spellcasting';
import { sheetSpellcasting, spellcastingOf, type LoadedSpellcasting, type SheetSpellcasting } from '../domain/spellcasting/project';

export async function loadSpellcasting(c: Character, stored?: CharacterSpellcasting): Promise<LoadedSpellcasting> {
  return spellcastingOf(c, await loadRulesContext(), stored);
}

export async function loadSheetSpellcasting(c: Character): Promise<SheetSpellcasting> {
  const { state, lookup, legacy } = await loadSpellcasting(c);
  return sheetSpellcasting(state, lookup, legacy);
}
