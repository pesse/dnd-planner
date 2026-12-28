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

/**
 * Temporäre Trefferpunkte gehen zuerst. Unter 0 steht der überschüssige Schaden: Erreicht der eines
 * Treffers das Maximum, ist die Figur tot (SRD 5.2); jeder Treffer am Boden ist ein Fehlschlag.
 */
export function damaged(c: HitPoints & Pick<Character, 'deathSaves'>, amount: number): PlayPatch {
  const hp = currentHp(c);
  if (hp === null) return {};
  const temp = Math.max(0, numberIn(c.hpTemp) ?? 0);
  const absorbed = Math.min(temp, amount);
  const taken = amount - absorbed;
  const max = numberIn(c.hpMax);
  const { successes = 0, failures = 0 } = c.deathSaves ?? {};
  const killed = !!max && taken - Math.max(0, hp) >= max;
  return {
    hpCurrent: String(hp - taken),
    ...(absorbed ? { hpTemp: temp > absorbed ? String(temp - absorbed) : '' } : {}),
    ...(killed || (hp <= 0 && taken > 0) ? {
      deathSaves: {
        // Wer stabil war, würfelt nach einem Treffer von vorn.
        successes: successes >= 3 ? 0 : successes,
        failures: killed ? 3 : Math.min(3, failures + 1),
      },
    } : {}),
  };
}

/** Erst über 0 verfallen die Todesrettungswürfe — sonst müsste ein Stabiler nach Heilung im Minus wieder würfeln. */
export function healed(c: HitPoints, amount: number): PlayPatch {
  const hp = currentHp(c);
  if (hp === null) return {};
  const hpCurrent = healedHp(String(hp), numberIn(c.hpMax), amount);
  return { hpCurrent, ...(amount > 0 && Number(hpCurrent) > 0 ? { deathSaves: undefined } : {}) };
}

export function withDeathSaves(saves: Character['deathSaves'], patch: Partial<NonNullable<Character['deathSaves']>>): Character['deathSaves'] {
  const next = { successes: 0, failures: 0, ...saves, ...patch };
  return next.successes || next.failures ? next : undefined;
}

/** SRD 5.2: Jede W20-Prüfung sinkt um das Doppelte der Erschöpfungsstufe. */
export const exhaustionPenalty = (c: Pick<Character, 'exhaustion'>): number => -2 * (c.exhaustion || 0);

/** SRD 5.2: ab 10 ein Erfolg, bei einer gewürfelten 1 zwei Fehlschläge, bei einer 20 ein Trefferpunkt. */
export function deathSaved(c: HitPoints & Pick<Character, 'deathSaves'>, natural: number, total: number): PlayPatch {
  if (natural === 20) return { hpCurrent: '1', deathSaves: undefined };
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
