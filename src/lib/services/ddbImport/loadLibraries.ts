import { getAllItemsByDir } from '$lib/libraries/itemLibrary';
import { buildItemIndex } from '$lib/domain/items';
import { getSpellLibrary } from '$lib/libraries/spellLibrary';
import { buildSpellIndex } from '$lib/domain/spells';
import { getClasses } from '$lib/libraries/classLibrary';
import { getSpeciesByKey, getSpeciesList } from '$lib/libraries/speciesLibrary';
import { getBackgroundByKey, getBackgroundsList } from '$lib/libraries/backgroundsLibrary';
import { getFeats } from '$lib/libraries/featsLibrary';
import { getProgressionByKey } from '../../libraries/classLibrary';
import type { DdbImportLibraries } from './assemble';

export async function loadDdbImportLibraries(): Promise<DdbImportLibraries> {
  const [itemsByDir, spellList, classes, species, backgrounds, feats] = await Promise.all([
    getAllItemsByDir(), getSpellLibrary(), getClasses(), getSpeciesList(), getBackgroundsList(), getFeats(),
  ]);
  return {
    classes, species, backgrounds, feats, spellList,
    items: buildItemIndex(itemsByDir),
    spells: buildSpellIndex(spellList),
    speciesByKey: async (key) => (await getSpeciesByKey(key)) ?? null,
    backgroundByKey: async (key) => (await getBackgroundByKey(key)) ?? null,
    classByKey: getProgressionByKey,
  };
}
