/** Ein Druckbündel ohne Vault: die Werte der Datei, alles aus der Bibliothek leer. */
import type { CharacterPrintData } from '../../src/lib/print/character/pages/types';
import type { Character } from '../../src/lib/schemas/characterSchema';
import { characterSheetValues, type SheetAttack } from '../../src/lib/services/characterSheetValues';

export const printDataOf = (character: Character, over: Partial<CharacterPrintData> = {}): CharacterPrintData => ({
  ...characterSheetValues(character, null),
  character,
  portraitUrl: '',
  companionImageUrl: '',
  freetext: '',
  features: { speciesGroups: [], classGroups: [], backgroundGroups: [], featEntries: [], orphanChoices: [] },
  masteryAllowance: 0,
  cardItems: [],
  figure: null,
  images: [],
  spellCards: '',
  itemCards: '',
  ...over,
});

export const sheetAttack = (over: Partial<SheetAttack>): SheetAttack => ({
  name: '', mastery: undefined, origin: null, bonus: '', count: null, damage: '', type: '', range: '', note: '', effects: [], ...over,
} as SheetAttack);
