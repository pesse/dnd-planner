/** Würfe der Würfel-Box als reine Rechnung. */
import { addToPool, parsePool, poolDe, throwDice, throwPool, type DicePool } from '../../utils/dice';
import type { Roll } from './diceLog.svelte';

const LIMIT = { count: 100, sides: 1000 };

export const critOf = (d20: number): Roll['crit'] => (d20 === 20 ? 'hit' : d20 === 1 ? 'miss' : null);

export function rollable(pool: DicePool | null): pool is DicePool {
  const count = pool?.dice.reduce((n, d) => n + d.count, 0) ?? 0;
  return !!pool && count > 0 && count <= LIMIT.count && pool.dice.every((d) => d.sides >= 2 && d.sides <= LIMIT.sides);
}

export function thrownRoll(formula: string, random?: () => number): Omit<Roll, 'id'> | null {
  const pool = parsePool(formula);
  if (!rollable(pool)) return null;
  const t = throwPool(pool, random);
  const label = poolDe(pool);
  const single = t.dice.length === 1 && t.dice[0].sides === 20;
  return { formula: label, label, dice: t.dice, kept: null, bonus: pool.bonus, total: t.total, crit: single ? critOf(t.dice[0].value) : null };
}

/**
 * `latest` plus frisch geworfene `formula` als EIN Wurf — „1W6 Wucht und 2W8 Stich" übernimmt
 * Schaden/Heilung so als Ganzes. `null`, wenn `latest` keine Formel hat (Vorteil/Nachteil).
 */
export function addedRoll(latest: Roll | undefined, formula: string, random?: () => number): Omit<Roll, 'id'> | null {
  const base = latest?.formula ? parsePool(latest.formula) : null;
  const pool = parsePool(formula);
  if (!latest || !base || !rollable(pool)) return null;
  const merged = pool.dice.reduce((p, d) => addToPool(p, d.sides, d.count), { ...base, bonus: base.bonus + pool.bonus });
  if (!rollable(merged)) return null;
  const t = throwPool(pool, random);
  const label = poolDe(merged);
  return { formula: label, label, dice: [...latest.dice, ...t.dice], kept: null, bonus: merged.bonus, total: latest.total + t.total, crit: null, landed: latest.dice.length };
}

export interface Check {
  title: string;
  bonus: number;
  advantage?: boolean;
  /** Der Wurf ist schon verrechnet und lässt sich nicht mehr um einen zweiten W20 ergänzen. */
  booked?: boolean;
}

export type RollMode = 'adv' | 'dis';

const MODE_DE: Record<RollMode, string> = { adv: 'Vorteil', dis: 'Nachteil' };

const d20 = (random?: () => number) => ({ sides: 20, value: throwDice({ count: 1, sides: 20, bonus: 0 }, random).total });

function pairRoll(title: string, dice: Roll['dice'], bonus: number, mode: RollMode): Omit<Roll, 'id'> {
  const values = dice.map((d) => d.value);
  const kept = mode === 'adv' ? Math.max(...values) : Math.min(...values);
  const what = `${poolDe({ dice: [{ count: 1, sides: 20 }], bonus })} mit ${MODE_DE[mode]}`;
  return { formula: '', label: title ? `${title}: ${what}` : what, dice, kept, bonus, total: kept + bonus, crit: critOf(kept), ...(title ? { noHp: true } : {}) };
}

/** Zwei W20 ohne Probe. */
export const modeRoll = (mode: RollMode, random?: () => number): Omit<Roll, 'id'> =>
  pairRoll('', [d20(random), d20(random)], 0, mode);

export function checkRoll({ title, bonus, advantage, booked }: Check, random?: () => number): Omit<Roll, 'id'> {
  if (advantage) return pairRoll(title, [d20(random), d20(random)], bonus, 'adv');
  const die = d20(random);
  const formula = poolDe({ dice: [{ count: 1, sides: 20 }], bonus });
  return {
    formula, label: `${title}: ${formula}`, dice: [die], kept: null, bonus, total: die.value + bonus, crit: critOf(die.value), noHp: true,
    ...(booked ? {} : { check: { title, bonus } }),
  };
}

/** Der zweite W20 zu einer Probe, die schon liegt. */
export function secondDie(latest: Roll | undefined, mode: RollMode, random?: () => number): Omit<Roll, 'id'> | null {
  if (!latest?.check) return null;
  return { ...pairRoll(latest.check.title, [...latest.dice, d20(random)], latest.check.bonus, mode), landed: 1 };
}
