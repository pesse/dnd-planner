/** Was ein Charakter mitbringt, damit seine Deklarationen aufgelöst werden. */
import type {
  CharacterBackground,
  CharacterClass,
  CharacterFeatureEntry,
  CharacterSpecies,
  OptionPick,
} from '$lib/schemas/characterSchema';

export interface DeclaringCharacter {
  classes?: CharacterClass[];
  species?: CharacterSpecies;
  backgroundRef?: CharacterBackground;
  features?: CharacterFeatureEntry[];
  optionPicks?: OptionPick[];
}
