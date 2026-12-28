/** Der Spielstand: was sich am Tisch ändert und die Karte sofort speichert. */
import type { Character } from '../../schemas/characterSchema';
import { healedHp, spendHitDie } from './hitDice';

export type PlayPatch = Partial<Pick<Character,
  | 'hpCurrent' | 'hpTemp' | 'heroicInspiration' | 'exhaustion' | 'hitDiceSpent' | 'currency'
  | 'resourcesSpent' | 'deathSaves' | 'sessionNotes'>>;

const numberIn = (text: string): number | null => {
  const n = Number.parseInt(text.trim(), 10);
  return Number.isNaN(n) ? null : n;
};

type HitPoints = Pick<Character, 'hpCurrent' | 'hpTemp' | 'hpMax'>;

/** Leer heißt unverletzt. null = weder aktueller Wert noch Maximum bekannt. */
export const currentHp = (c: HitPoints): number | null => numberIn(c.hpCurrent) ?? numberIn(c.hpMax);

/** Temporäre Trefferpunkte gehen zuerst. */
export function damaged(c: HitPoints, amount: number): PlayPatch {
  const hp = currentHp(c);
  if (hp === null) return {};
  const temp = Math.max(0, numberIn(c.hpTemp) ?? 0);
  const absorbed = Math.min(temp, amount);
  return {
    hpCurrent: String(Math.max(0, hp - (amount - absorbed))),
    ...(absorbed ? { hpTemp: temp > absorbed ? String(temp - absorbed) : '' } : {}),
  };
}

/** SRD 5.2: Wer Trefferpunkte zurückerhält, fängt bei den Todesrettungswürfen neu an. */
export function healed(c: HitPoints, amount: number): PlayPatch {
  const hp = currentHp(c);
  if (hp === null) return {};
  return { hpCurrent: healedHp(String(hp), numberIn(c.hpMax), amount), ...(amount > 0 ? { deathSaves: undefined } : {}) };
}

export function withDeathSaves(saves: Character['deathSaves'], patch: Partial<NonNullable<Character['deathSaves']>>): Character['deathSaves'] {
  const next = { successes: 0, failures: 0, ...saves, ...patch };
  return next.successes || next.failures ? next : undefined;
}

/** SRD 5.2: Jede W20-Prüfung sinkt um das Doppelte der Erschöpfungsstufe. */
export const exhaustionPenalty = (c: Pick<Character, 'exhaustion'>): number => -2 * (c.exhaustion || 0);

/** SRD 5.2: ab 10 ein Erfolg, bei einer gewürfelten 1 zwei Fehlschläge, bei einer 20 ein Trefferpunkt. */
export function deathSaved(c: HitPoints & Pick<Character, 'deathSaves'>, natural: number, total: number): PlayPatch {
  if (natural === 20) return healed(c, 1);
  const { successes = 0, failures = 0 } = c.deathSaves ?? {};
  return {
    deathSaves: withDeathSaves(c.deathSaves, natural !== 1 && total >= 10
      ? { successes: Math.min(3, successes + 1) }
      : { failures: Math.min(3, failures + (natural === 1 ? 2 : 1)) }),
  };
}

/** Wer unverletzt ist, verbraucht den Würfel ohne Heilung. */
export function hitDieSpent(c: HitPoints & Pick<Character, 'hitDiceSpent'>, die: number, heal: number): PlayPatch {
  return { hitDiceSpent: spendHitDie(c.hitDiceSpent, die), ...(c.hpCurrent.trim() ? healed(c, heal) : {}) };
}
