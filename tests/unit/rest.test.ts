import { describe, expect, it } from 'vitest';
import { restBlocked, rested } from '$lib/domain/derived/rest';
import type { ResolvedResource } from '$lib/domain/resources/resolve';

const pool = (id: string, recharge: ResolvedResource['recharge'], max: number[], shortRestRegain = 0): ResolvedResource => ({
  id, labelDe: id, recharge, max, shortRestRegain, featureKey: '', origin: 'class', classKey: '', shared: '',
  kind: max.length > 1 ? 'slots' : 'counter', die: '', additions: [], restoreDe: [], notesDe: [],
});
const pools = [
  pool('Plätze', 'long-rest', [4, 2]), pool('Pakt', 'short-rest', [0, 2]), pool('Rausch', 'long-rest', [4], 1),
  pool('Stab', 'dawn', [3]), pool('Wünsche', 'none', [3]),
];
const character = {
  hpCurrent: '5', hpMax: '27', hpTemp: '4', exhaustion: 2, hitDiceSpent: { 8: 2 }, deathSaves: undefined,
  resourcesSpent: { Plätze: [3, 1], Pakt: [0, 2], Rausch: [3], Stab: [1], Wünsche: [1] },
};

describe('Rast', () => {
  it('kurz: nur Vorräte der Kurzen Rast und einzeln Zurückgegebenes', () => {
    const { patch, gainsDe } = rested(character, 'short-rest', pools);
    expect(patch).toEqual({ resourcesSpent: { Plätze: [3, 1], Rausch: [2], Stab: [1], Wünsche: [1] } });
    expect(gainsDe).toEqual(['Pakt: alle zurück', 'Rausch: 1 zurück']);
  });
  it('lang: alles außer Morgengrauen und Einmaligem', () => {
    const { patch, dawnDe } = rested(character, 'long-rest', pools);
    expect(patch).toEqual({
      hpCurrent: '', hpTemp: '', hitDiceSpent: undefined, exhaustion: 1, deathSaves: undefined,
      resourcesSpent: { Stab: [1], Wünsche: [1] },
    });
    expect(dawnDe).toEqual(['Stab']);
  });
  it('meldet nichts, wo alles voll ist', () => {
    const full = { ...character, hpCurrent: '', hpTemp: '', exhaustion: 0, hitDiceSpent: undefined, resourcesSpent: undefined };
    expect(rested(full, 'long-rest', pools).gainsDe).toEqual([]);
  });
  it('braucht mindestens 1 Trefferpunkt', () => {
    expect(restBlocked({ ...character, hpCurrent: '-3' })).not.toBe('');
    expect(restBlocked({ ...character, hpCurrent: '1' })).toBe('');
  });
});
