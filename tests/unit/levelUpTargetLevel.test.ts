import { describe, expect, it } from 'vitest';
import { fromLevelOf, nextLevelOf } from '../../src/lib/services/levelUp/targetLevel';

const classes = [
  { sourceKey: 'srd-2024_paladin', name: 'Paladin', level: 5 },
  { sourceKey: 'srd-2024_monk', name: 'Mönch', level: 1 },
];

describe('Zielstufe zur Klassenwahl', () => {
  it('beginnt eine neue Klasse auf Stufe 1, egal wie hoch die bisherigen stehen', () => {
    expect(fromLevelOf(classes, 'new')).toBe(0);
    expect(nextLevelOf(classes, 'new')).toBe(1);
  });

  it('rechnet je vorhandener Klasse von deren eigener Stufe', () => {
    expect(nextLevelOf(classes, '0')).toBe(6);
    expect(nextLevelOf(classes, '1')).toBe(2);
  });

  it('bleibt bei Stufe 20 stehen', () => {
    expect(nextLevelOf([{ ...classes[0], level: 20 }], '0')).toBe(20);
  });
});
