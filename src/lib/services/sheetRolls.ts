/** Würfe vom Charakterbogen: Proben, Todesrettungswurf und Trefferwürfel nach SRD 5.2. */
import type { Character } from '../schemas/characterSchema';
import { hitDieHealing } from '../domain/derived/hitDice';
import { deathSaved, exhaustionPenalty, hitDieSpent, type PlayPatch } from '../domain/derived/playState';
import { poolDe, throwDice } from '../utils/dice';
import { rollCheck, showRoll } from './dice/diceTray.svelte';
import type { Check } from './dice/rollMath';

export function rollSheetCheck(c: Pick<Character, 'exhaustion'>, check: Check) {
  const penalty = exhaustionPenalty(c);
  return rollCheck({
    ...check,
    title: penalty ? `${check.title} (Erschöpfung −${-penalty})` : check.title,
    bonus: check.bonus + penalty,
  });
}

export function rollDeathSave(c: Character, advantage: boolean): PlayPatch {
  const roll = rollSheetCheck(c, { title: 'Todesrettungswurf', bonus: 0, advantage, booked: true });
  return deathSaved(c, roll.kept ?? roll.dice[0].value, roll.total);
}

export function rollHitDie(c: Character, die: number): PlayPatch {
  const value = throwDice({ count: 1, sides: die, bonus: 0 }).total;
  const bonus = c.mods.con;
  const heal = hitDieHealing(value, bonus);
  const formula = poolDe({ dice: [{ count: 1, sides: die }], bonus });
  showRoll({ formula, label: `Trefferwürfel: ${formula}`, dice: [{ sides: die, value }], kept: null, bonus, total: heal, crit: null, noHp: true });
  return hitDieSpent(c, die, heal);
}
