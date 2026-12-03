/**
 * Die fünf Bibliotheken, die der Charakterbogen für Autocomplete, Tooltips und die
 * Altformat-Erkennung braucht. Einmal je Charakteransicht erzeugt, indiziert reaktiv.
 */
import { getAllItemsByDir } from '../libraries/itemLibrary';
import { buildItemIndex, type ItemInfo } from '../domain/items';
import { getSpellLibrary } from '../libraries/spellLibrary';
import { buildSpellIndex, type SpellInfo } from '../domain/spells';
import { getClasses, type ClassInfo } from '../libraries/classLibrary';
import { getSpeciesList, type SpeciesInfo } from '../libraries/speciesLibrary';
import { getBackgroundsList, type BackgroundInfo } from '../libraries/backgroundsLibrary';

export type FormLibraries = ReturnType<typeof createFormLibraries>;

export function createFormLibraries() {
  let itemsByDir = $state<Record<string, ItemInfo[]>>({});
  let itemsLoaded = $state(false);
  let spells = $state<SpellInfo[]>([]);
  let classes = $state<ClassInfo[]>([]);
  let species = $state<SpeciesInfo[]>([]);
  let backgrounds = $state<BackgroundInfo[]>([]);

  $effect(() => { getAllItemsByDir().then((x) => { itemsByDir = x; itemsLoaded = true; }); });
  $effect(() => { getSpellLibrary().then((x) => { spells = x; }); });
  $effect(() => { getClasses().then((x) => { classes = x; }); });
  $effect(() => { getSpeciesList().then((x) => { species = x; }); });
  $effect(() => { getBackgroundsList().then((x) => { backgrounds = x; }); });

  /** Nach `createSpellInline`: der Modul-Cache ist neu, aber `spells` bliebe sonst der alte Stand. */
  async function reloadSpells(): Promise<void> {
    spells = await getSpellLibrary();
  }

  const itemIndex = $derived(buildItemIndex(itemsByDir));
  const spellIndex = $derived(buildSpellIndex(spells));

  return {
    get itemsByDir() { return itemsByDir; },
    get weapons() { return itemsByDir.weapon ?? []; },
    get itemIndex() { return itemIndex; },
    /** Auch bei leerem Vault einmal `true` — `itemsByDir` allein unterschiede das nicht vom Laden. */
    get itemsLoaded() { return itemsLoaded; },
    get spells() { return spells; },
    get spellIndex() { return spellIndex; },
    reloadSpells,
    get classes() { return classes; },
    get species() { return species; },
    get backgrounds() { return backgrounds; },
  };
}
