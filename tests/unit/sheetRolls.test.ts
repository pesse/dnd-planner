import { afterEach, describe, expect, it, vi } from 'vitest';
import { deathSaved, exhaustionPenalty, hitDieSpent } from '$lib/domain/derived/playState';
import { checkRoll, damageRoll, isRollable, secondDie } from '$lib/services/dice/rollMath';
import type { Roll } from '$lib/services/dice/diceLog.svelte';
import { rollDeathSave, rollHitDie, rollSheetCheck } from '$lib/services/sheetRolls';
import type { Character } from '$lib/schemas/characterSchema';

// Vitest übersetzt keine Runes; der Verlauf ist hier eine schlichte Liste.
const log = vi.hoisted((): { latest?: Omit<Roll, 'id'> } => ({}));
vi.mock('$lib/services/dice/diceTray.svelte', async () => {
  const math = await import('$lib/services/dice/rollMath');
  return {
    showRoll: (roll: Omit<Roll, 'id'>) => (log.latest = roll),
    rollCheck: (check: Parameters<typeof math.checkRoll>[0]) => (log.latest = math.checkRoll(check)),
  };
});

const face = (value: number, sides = 20) => (value - 0.5) / sides;
const sequence = (...values: number[]) => () => values.shift()!;
const hero = (patch: Partial<Character> = {}) =>
  ({ hpCurrent: '5', hpTemp: '', hpMax: '20', exhaustion: 0, mods: { con: 2 }, ...patch }) as Character;

afterEach(() => vi.restoreAllMocks());

describe('Proben', () => {
  it('trägt Namen und Bonus, auch unter null', () => {
    const roll = checkRoll({ title: 'Heimlichkeit', bonus: -3 }, sequence(face(1)));
    expect(roll).toMatchObject({ label: 'Heimlichkeit: 1W20 − 3', total: -2, crit: 'miss' });
  });
  it('mit Vorteil zählt der höhere W20', () => {
    expect(checkRoll({ title: 'Athletik', bonus: 4, advantage: true }, sequence(face(7), face(15)))).toMatchObject({ kept: 15, total: 19 });
  });
  it('ergänzt eine liegende Probe um den zweiten W20', () => {
    const first = { id: 1, ...checkRoll({ title: 'Athletik', bonus: 4 }, sequence(face(12))) };
    const pair = secondDie(first, 'dis', sequence(face(3)))!;
    expect(pair).toMatchObject({ kept: 3, total: 7, landed: 1 });
    expect(secondDie({ id: 2, ...pair }, 'adv')).toBeNull();
  });
  it('Erschöpfung zieht je Stufe 2 ab', () => {
    expect(exhaustionPenalty({ exhaustion: 2 })).toBe(-4);
    vi.spyOn(Math, 'random').mockReturnValue(face(10));
    expect(rollSheetCheck(hero({ exhaustion: 2 }), { title: 'Religion', bonus: 1 }).total).toBe(7);
  });
});

describe('Angriffe', () => {
  const swing = (n: number) => ({ id: 1, ...checkRoll({ title: 'Dolch', attack: 'Dolch', bonus: 5 }, sequence(face(n))) });
  it('verdoppelt nach einer natürlichen 20 die Würfel, nicht den Zuschlag', () => {
    const roll = damageRoll('Dolch', '1W4+3', swing(20), sequence(face(2, 4), face(4, 4)))!;
    expect(roll).toMatchObject({ label: 'Dolch, kritischer Schaden: 2W4 + 3', total: 9, damageOf: 'Dolch' });
  });
  it('sonst und bei einem anderen Angriff einfach', () => {
    expect(damageRoll('Dolch', '1W4+3', swing(19))!.dice).toHaveLength(1);
    expect(damageRoll('Bogen', '1W6', swing(20))!.dice).toHaveLength(1);
  });
  it('erkennt den kritischen Treffer auch nach nachträglichem Vorteil', () => {
    const pair = { id: 2, ...secondDie(swing(4), 'adv', sequence(face(20)))! };
    expect(damageRoll('Dolch', '1W4', pair)!.dice).toHaveLength(2);
  });
  it('kennt Schaden ohne Würfel', () => {
    expect([isRollable('1W6-1'), isRollable('1d4+1'), isRollable(''), isRollable('5')]).toEqual([true, true, false, false]);
  });
});

describe('Todesrettungswurf', () => {
  const dying = hero({ hpCurrent: '0', deathSaves: { successes: 1, failures: 2 } });
  it.each([[10, { successes: 2, failures: 2 }], [9, { successes: 1, failures: 3 }], [1, { successes: 1, failures: 3 }]])(
    'gewürfelte %i', (n, deathSaves) => expect(deathSaved(dying, n, n)).toEqual({ deathSaves }));
  it('eine 1 zählt doppelt, eine 20 bringt 1 Trefferpunkt zurück', () => {
    expect(deathSaved(hero({ hpCurrent: '0' }), 1, 1).deathSaves).toEqual({ successes: 0, failures: 2 });
    expect(deathSaved(dying, 20, 20)).toEqual({ hpCurrent: '1', deathSaves: undefined });
  });
  it('lässt sich nachträglich nicht um einen W20 ergänzen', () => {
    rollDeathSave(dying, false);
    expect(secondDie({ id: 0, ...log.latest! }, 'adv')).toBeNull();
  });
});

describe('Trefferwürfel', () => {
  it('heilt Wurf plus Konstitution, mindestens 1', () => {
    vi.spyOn(Math, 'random').mockReturnValue(face(6, 8));
    expect(rollHitDie(hero(), 8)).toMatchObject({ hitDiceSpent: { 8: 1 }, hpCurrent: '13' });
    vi.spyOn(Math, 'random').mockReturnValue(face(1, 8));
    expect(rollHitDie(hero({ mods: { con: -3 } as Character['mods'] }), 8).hpCurrent).toBe('6');
    expect(log.latest!.total).toBe(1);
  });
  it('verbraucht bei Unverletzten nur den Würfel', () => {
    expect(hitDieSpent(hero({ hpCurrent: '' }), 8, 5)).toEqual({ hitDiceSpent: { 8: 1 } });
  });
});
