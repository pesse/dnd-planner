/** Trefferwürfel-Vorrat aus den Klassen, verbraucht bei kurzer Rast, zurück bei langer Rast. */
import { classOf, type RulesContext } from '../rulesContext';
import type { Character } from '../../schemas/characterSchema';

export interface HitDieStock { die: number; total: number }

/** Verbrauchte Würfel je Würfelgröße, wie `character.hitDiceSpent` sie speichert. */
export type HitDiceSpent = Record<string, number>;

/** Große Würfel zuerst; fehlt, solange ein Trefferwürfel unbekannt ist. */
export function hitDiceStock(classes: Character['classes'], ctx: Pick<RulesContext, 'classes'>): HitDieStock[] | undefined {
  const count = new Map<number, number>();
  for (const cls of classes) {
    const die = classOf(ctx, cls.sourceKey)?.hitDie ?? 0;
    if (!die) return undefined;
    count.set(die, (count.get(die) ?? 0) + (cls.level || 1));
  }
  if (!count.size) return undefined;
  return [...count].sort(([a], [b]) => b - a).map(([die, total]) => ({ die, total }));
}

/** „5W10 + 2W8“ — der volle Vorrat. */
export function hitDicePool(classes: Character['classes'], ctx: Pick<RulesContext, 'classes'>): string | undefined {
  const stock = hitDiceStock(classes, ctx);
  return stock && hitDiceText(stock);
}

/** Ein Stufenverlust kann mehr Verbrauchtes hinterlassen, als der Vorrat noch hat. */
export const spentOf = (s: HitDieStock, spent: HitDiceSpent | undefined): number =>
  Math.min(s.total, Math.max(0, spent?.[s.die] ?? 0));

export const leftOf = (s: HitDieStock, spent: HitDiceSpent | undefined): number => s.total - spentOf(s, spent);

/** „3/5W10 + 2W8“: verbleibend/gesamt, aber nur bei Würfeln, von denen etwas verbraucht ist. */
export function hitDiceText(stock: readonly HitDieStock[], spent?: HitDiceSpent): string {
  return stock
    .map((s) => (spentOf(s, spent) ? `${leftOf(s, spent)}/${s.total}W${s.die}` : `${s.total}W${s.die}`))
    .join(' + ');
}

export function spendHitDie(spent: HitDiceSpent | undefined, die: number): HitDiceSpent {
  return { ...spent, [die]: (spent?.[die] ?? 0) + 1 };
}

export function returnHitDie(spent: HitDiceSpent | undefined, die: number): HitDiceSpent {
  const out: HitDiceSpent = { ...spent };
  const left = (out[die] ?? 0) - 1;
  if (left > 0) out[die] = left;
  else delete out[die];
  return out;
}

/** Ein voller Vorrat fällt aus der Datei; undefined = kein Würfel mehr verbraucht. */
export function withHitDiceLeft(spent: HitDiceSpent | undefined, s: HitDieStock, left: number): HitDiceSpent | undefined {
  const { [s.die]: _, ...rest } = spent ?? {};
  const used = s.total - Math.max(0, Math.min(s.total, left));
  const out: HitDiceSpent = used ? { ...rest, [s.die]: used } : rest;
  return Object.keys(out).length ? out : undefined;
}

/** SRD 5.2, kurze Rast: Wurf plus KON-Modifikator, mindestens 1 je Würfel. */
export const hitDieHealing = (roll: number, conMod: number): number => Math.max(1, roll + conMod);

/** `hpCurrent` ist Freitext; leer heißt unverletzt. Ohne bekanntes Maximum wird nicht gedeckelt.
 *  Heilung zählt ab 0 (SRD 5.2), auch wenn überschüssiger Schaden im Minus steht. */
export function healedHp(hpCurrent: string, hpMax: number | null, amount: number): string {
  const current = Number.parseInt(hpCurrent.trim(), 10);
  if (Number.isNaN(current)) return hpCurrent;
  const healed = Math.max(0, current) + amount;
  return String(hpMax === null ? healed : Math.min(hpMax, healed));
}
