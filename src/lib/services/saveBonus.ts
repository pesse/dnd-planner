/** Rettungswurf-Bonus aus einem deklarierten Betrag. */
import type { AbilityScores } from '../schemas/abilities';
import type { SaveBonusValue } from '../schemas/savingThrow';
import { resolveAmount } from '../domain/resources/amount';

export function resolveSaveBonus(value: SaveBonusValue, mods: AbilityScores, profBonus: number): number {
  return resolveAmount(value, { level: 0, profBonus, mods, column: () => undefined });
}
