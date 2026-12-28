/** Würfel-Box von Kampfkarte und Charakterbogen: ob sie offen ist, welcher Wurf in ihr liegt, und das Werfen selbst. */
import { diceLog, logRoll, type Roll } from './diceLog.svelte';
import { addedRoll, checkRoll, damageRoll, modeRoll, secondDie, thrownRoll, type Check, type RollMode } from './rollMath';

/** `shared`: Würfe erscheinen auch im Spielerfenster. */
export const diceTray = $state({ open: false, formula: '', shared: false });

/** Wirft den Wurf und legt ihn in den Verlauf; `false`, wenn er nicht zu werfen ist. */
export function rollFormula(formula: string): boolean {
  const roll = thrownRoll(formula);
  if (roll) logRoll(roll);
  return !!roll;
}

/** Ersetzt den letzten Wurf durch die Summe mit `formula`; ohne addierbaren Wurf ein neuer. */
export function addToLatest(formula: string): boolean {
  const [latest, ...rest] = diceLog.rolls;
  const sum = addedRoll(latest, formula);
  if (!sum) return rollFormula(formula);
  diceLog.rolls = rest;
  logRoll(sum);
  return true;
}

/** Ein Würfelverweis im Text: Box auf und gleich werfen; `add` (Strg+Klick) legt ihn zum letzten Wurf. */
export function rollNow(formula: string, add = false): void {
  diceTray.open = true;
  if (add) addToLatest(formula);
  else rollFormula(formula);
}

/** Box auf und den fertigen Wurf hinein. */
export function showRoll<T extends Omit<Roll, 'id'>>(roll: T): T {
  diceTray.open = true;
  logRoll(roll);
  return roll;
}

export const rollCheck = (check: Check): Omit<Roll, 'id'> => showRoll(checkRoll(check));

/** Nach einer natürlichen 20 mit demselben Angriff kritisch. */
export function rollDamage(attack: string, formula: string): void {
  const roll = damageRoll(attack, formula, diceLog.rolls[0]);
  if (roll) showRoll(roll);
}

/** Vorteil oder Nachteil: ergänzt die letzte Probe, sonst zwei freie W20. */
export function rollMode(mode: RollMode): void {
  const [latest, ...rest] = diceLog.rolls;
  const pair = secondDie(latest, mode);
  if (pair) diceLog.rolls = rest;
  logRoll(pair ?? modeRoll(mode));
}
