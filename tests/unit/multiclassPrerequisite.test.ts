import { describe, expect, it } from 'vitest';
import { multiclassPrerequisiteGaps } from '../../src/lib/domain/core/multiclassPrerequisite';
import type { AbilityName } from '../../src/lib/schemas/abilities';

const cls = (nameDe: string, primaryAbilities: AbilityName[], primaryJoin: 'or' | 'and' = 'or') =>
  ({ name: nameDe, nameDe, overview: { primaryAbilities, primaryJoin } });

const scores = { str: 15, dex: 10, con: 14, int: 8, wis: 12, cha: 13 };
const barbarian = cls('Barbar', ['Strength']);
const druid = cls('Druide', ['Wisdom']);
const fighter = cls('Kämpfer', ['Strength', 'Dexterity']);
const paladin = cls('Paladin', ['Strength', 'Charisma'], 'and');
const monk = cls('Mönch', ['Dexterity', 'Wisdom'], 'and');

describe('Voraussetzung der Klassenkombination', () => {
  it('prüft die neue UND die bisherigen Klassen (SRD-Beispiel Barbar → Druide)', () => {
    expect(multiclassPrerequisiteGaps(druid, [barbarian], scores)).toEqual(['Druide: Weisheit 13']);
    expect(multiclassPrerequisiteGaps(druid, [barbarian], { ...scores, wis: 13 })).toEqual([]);
    expect(multiclassPrerequisiteGaps(paladin, [druid], scores)).toEqual(['Druide: Weisheit 13']);
  });

  it('unterscheidet „oder“ und „und“', () => {
    expect(multiclassPrerequisiteGaps(fighter, [], { ...scores, str: 8, dex: 13 })).toEqual([]);
    expect(multiclassPrerequisiteGaps(paladin, [], scores)).toEqual([]);
    expect(multiclassPrerequisiteGaps(monk, [], scores)).toEqual(['Mönch: Geschicklichkeit und Weisheit 13']);
  });

  it('übergeht Klassen ohne Hauptattribut (Homebrew)', () => {
    expect(multiclassPrerequisiteGaps({ name: 'Homebrew' }, [], scores)).toEqual([]);
  });
});
