/** Was eine beendete Rast zurückbringt (SRD 5.2). */
import type { Character } from '$lib/schemas/characterSchema';
import { currentHp, type PlayPatch } from './playState';
import type { ResolvedResource } from '../resources/resolve';
import { resourceLeft, type ResourcesSpent } from '../resources/spent';

export type RestKind = 'short-rest' | 'long-rest';

export interface RestResult {
  patch: PlayPatch;
  /** Je Änderung eine Zeile, als Bogentext. */
  gainsDe: string[];
  /** Verbrauchte Vorräte, die erst das Morgengrauen auffüllt — viele davon nur um einen Wurf. */
  dawnDe: string[];
}

type RestingCharacter = Pick<Character,
  'hpCurrent' | 'hpMax' | 'hpTemp' | 'exhaustion' | 'hitDiceSpent' | 'resourcesSpent' | 'deathSaves'>;

const spentIn = (pool: ResolvedResource, spent: ResourcesSpent | undefined): number =>
  pool.max.reduce((n, max, i) => n + max - resourceLeft(spent, pool.id, i, max), 0);

/** Leer, wenn die Rast beginnen darf. */
export const restBlocked = (c: RestingCharacter): string =>
  (currentHp(c) ?? 1) <= 0 ? 'Eine Rast braucht mindestens 1 Trefferpunkt' : '';

function refilled(kind: RestKind, pools: ResolvedResource[], spent: ResourcesSpent | undefined) {
  const next: ResourcesSpent = { ...spent };
  const gainsDe: string[] = [];
  for (const pool of pools) {
    const used = spentIn(pool, spent);
    if (!used) continue;
    if (pool.recharge === 'short-rest' || pool.recharge === kind) {
      delete next[pool.id];
      gainsDe.push(`${pool.labelDe}: alle zurück`);
    } else if (kind === 'short-rest' && pool.recharge === 'long-rest' && pool.shortRestRegain > 0) {
      const back = Math.min(used, pool.shortRestRegain);
      if (back === used) delete next[pool.id];
      else next[pool.id] = [used - back];
      gainsDe.push(`${pool.labelDe}: ${back} zurück`);
    }
  }
  return { resourcesSpent: Object.keys(next).length ? next : undefined, gainsDe };
}

export function rested(c: RestingCharacter, kind: RestKind, pools: ResolvedResource[]): RestResult {
  const { resourcesSpent, gainsDe } = refilled(kind, pools, c.resourcesSpent);
  const dawnDe = pools.filter((p) => p.recharge === 'dawn' && spentIn(p, c.resourcesSpent)).map((p) => p.labelDe);
  if (kind === 'short-rest') return { patch: { resourcesSpent }, gainsDe, dawnDe };

  const hp = currentHp(c);
  const body = [
    hp !== null && String(hp) !== c.hpMax.trim() ? `Trefferpunkte: ${hp} → ${c.hpMax.trim() || 'Maximum'}` : '',
    Object.values(c.hitDiceSpent ?? {}).some((n) => n > 0) ? 'Trefferwürfel: alle zurück' : '',
    Number.parseInt(c.hpTemp, 10) > 0 ? 'Temporäre Trefferpunkte verfallen' : '',
    c.exhaustion > 0 ? `Erschöpfung: ${c.exhaustion} → ${c.exhaustion - 1}` : '',
  ].filter(Boolean);
  return {
    patch: {
      // Leer heißt unverletzt und bleibt es auch, wenn das Maximum steigt.
      hpCurrent: '',
      hpTemp: '',
      hitDiceSpent: undefined,
      exhaustion: Math.max(0, c.exhaustion - 1),
      deathSaves: undefined,
      resourcesSpent,
    },
    gainsDe: [...body, ...gainsDe],
    dawnDe,
  };
}
