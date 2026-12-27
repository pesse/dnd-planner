/** Start- und Zielstufe zur Klassenwahl des Stufenaufstiegs. */
import type { CharacterClass } from '../../schemas/characterSchema';

/** Index in `classes` als Text, oder `'new'` für eine weitere Klasse. */
export type ClassChoice = string;

export function fromLevelOf(classes: readonly CharacterClass[], choice: ClassChoice): number {
  return choice === 'new' ? 0 : (classes[Number(choice)]?.level ?? 1);
}

export function nextLevelOf(classes: readonly CharacterClass[], choice: ClassChoice): number {
  return Math.min(20, fromLevelOf(classes, choice) + 1);
}
