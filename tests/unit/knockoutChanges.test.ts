import { describe, expect, it } from 'vitest';
import { knockoutChangeSchema, knockoutSchema, type KnockoutChange } from '../../src/lib/schemas/knockout';
import { applyKnockoutChanges, knockoutsWithChroniclers, withChange } from '../../src/lib/services/sharing/knockoutChanges';

const T = (n: number) => `2026-12-28T1${n}:00:00.000Z`;
const ko = (patch: object = {}) => knockoutSchema.parse({ id: 'k1', character: 'a', name: 'A', session: 's7', cause: 'Goblin', ...patch });
const change = (patch: Partial<KnockoutChange> = {}) => knockoutChangeSchema.parse({ id: 'n1', character: 'a', name: 'A', session: 's7', cause: 'Sturz', updatedAt: T(0), ...patch });
const from = (...changes: KnockoutChange[]) => [{ memberId: 'm', changes }];
const all = [{ memberId: 'm', session: '' }];

describe('K.O.s vom Chronisten', () => {
  it('übernimmt Neues, Änderungen und Löschungen, jeden Stand nur einmal', () => {
    const members = from(change(), change({ id: 'k1', base: 'Goblin', cause: 'Hexe' }), change({ id: 'k2', base: 'Goblin', removed: true }));
    const r = applyKnockoutChanges([ko(), ko({ id: 'k2' })], [], all, members);
    expect(r.knockouts.map((k) => [k.id, k.cause])).toEqual([['k1', 'Hexe'], ['n1', 'Sturz']]);
    expect(applyKnockoutChanges(r.knockouts, r.applied, all, members)).toMatchObject({ adopted: 0, knockouts: r.knockouts });
  });

  it('nimmt nichts von anderen Spielern und nichts außerhalb der Session an', () => {
    for (const chroniclers of [[], [{ memberId: 'x', session: '' }], [{ memberId: 'm', session: 's8' }]]) {
      expect(applyKnockoutChanges([ko()], [], chroniclers, from(change())).knockouts).toEqual([ko()]);
      expect(knockoutsWithChroniclers([ko()], { chroniclers, applied: [] }, from(change()))).toEqual([ko()]);
    }
  });

  it('lässt stehen, was die SL geändert, und gelöscht, was sie gelöscht hat', () => {
    expect(applyKnockoutChanges([ko({ cause: 'SL' })], [], all, from(change({ id: 'k1', base: 'Goblin' }))).knockouts[0].cause).toBe('SL');
    const first = applyKnockoutChanges([], [], all, from(change()));
    expect(applyKnockoutChanges([], first.applied, all, from(change({ updatedAt: T(1), cause: 'Neu' }))).knockouts).toEqual([]);
  });

  it('nimmt Korrektur und Löschung an, die vor der Kenntnis der Übernahme entstanden', () => {
    const first = applyKnockoutChanges([], [], all, from(change()));
    expect(applyKnockoutChanges(first.knockouts, first.applied, all, from(change({ updatedAt: T(1), cause: 'Neu' }))).knockouts[0].cause).toBe('Neu');
    expect(applyKnockoutChanges(first.knockouts, first.applied, all, from(change({ updatedAt: T(1), removed: true }))).knockouts).toEqual([]);
  });

  it('zeigt den Spielern Eingetragenes sofort, nach der Übernahme nur noch das Veröffentlichte', () => {
    const members = from(change(), change({ id: 'k1', base: 'Goblin', cause: 'Hexe' }));
    expect(knockoutsWithChroniclers([ko()], { chroniclers: all, applied: [] }, members).map((k) => k.cause)).toEqual(['Hexe', 'Sturz']);
    const applied = [{ id: 'n1', updatedAt: T(0) }, { id: 'k1', updatedAt: T(0) }];
    expect(knockoutsWithChroniclers([ko()], { chroniclers: all, applied }, members)).toEqual([ko()]);
  });

  it('lässt eine geänderte Zeile an ihrem Platz', () => {
    const sent = [change(), change({ id: 'n2' })];
    expect(withChange(sent, change({ cause: 'Neu' })).map((c) => [c.id, c.cause])).toEqual([['n1', 'Neu'], ['n2', 'Sturz']]);
  });
});
