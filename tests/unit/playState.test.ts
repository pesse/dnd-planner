import { describe, expect, it } from 'vitest';
import { currentHp, damaged, healed, withDeathSaves } from '$lib/domain/derived/playState';
import { resourceLeft, withResourceLeft } from '$lib/domain/resources/spent';

const hp = (hpCurrent: string, hpTemp = '', hpMax = '27') => ({ hpCurrent, hpTemp, hpMax });

describe('Trefferpunkte am Tisch', () => {
  it('zieht temporäre Trefferpunkte zuerst ab', () => {
    expect(damaged(hp('20', '5'), 8)).toEqual({ hpCurrent: '17', hpTemp: '' });
    expect(damaged(hp('20', '5'), 3)).toEqual({ hpCurrent: '20', hpTemp: '2' });
  });
  it('rechnet bei leerem Feld vom Maximum und fällt nicht unter 0', () => {
    expect(damaged(hp(''), 7)).toEqual({ hpCurrent: '20' });
    expect(damaged(hp('3'), 30)).toEqual({ hpCurrent: '0' });
  });
  it('heilt höchstens bis zum Maximum und löscht die Todesrettungswürfe', () => {
    expect(healed(hp('0'), 5)).toEqual({ hpCurrent: '5', deathSaves: undefined });
    expect('deathSaves' in healed(hp('0'), 5)).toBe(true);
    expect(healed(hp('25'), 9).hpCurrent).toBe('27');
  });
  it('ändert nichts, solange keine Zahl bekannt ist', () => {
    expect(currentHp(hp('', '', ''))).toBeNull();
    expect(damaged(hp('', '', ''), 4)).toEqual({});
  });
});

describe('Todesrettungswürfe', () => {
  it('fallen ganz weg, wenn beide Reihen leer sind', () => {
    expect(withDeathSaves(undefined, { failures: 1 })).toEqual({ successes: 0, failures: 1 });
    expect(withDeathSaves({ successes: 0, failures: 1 }, { failures: 0 })).toBeUndefined();
  });
});

describe('Verbrauch von Vorräten', () => {
  it('merkt sich den Grad und räumt volle Vorräte weg', () => {
    const spent = withResourceLeft(undefined, 'slots', 1, 2, 1);
    expect(spent).toEqual({ slots: [0, 1] });
    expect(resourceLeft(spent, 'slots', 1, 2)).toBe(1);
    expect(resourceLeft(spent, 'slots', 0, 4)).toBe(4);
    expect(withResourceLeft(spent, 'slots', 1, 2, 2)).toBeUndefined();
  });
  it('zeigt nie weniger als null, wenn das Maximum gesunken ist', () => {
    expect(resourceLeft({ p: [5] }, 'p', 0, 3)).toBe(0);
  });
});
