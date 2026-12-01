/**
 * Freie Talentwahlen eines Aufstiegs: jede Talentkategorie außer Kampfstil, je erreichter Stufe.
 *
 *   npm run test -- featCategoryPicks
 */
import { describe, expect, it } from 'vitest';
import { countFeatsToPick } from '../../src/lib/services/levelUp/questions';
import type { LevelUpDelta } from '../../src/lib/services/levelUp';

const feature = (featCategory: string, gainedAt: number[]) =>
  ({ name: featCategory, gainedAt, grantsChoice: [{ kind: 'featCategory', featCategory, count: 1 }] });
const delta = (fromLevel: number, toLevel: number, featuresGained: unknown[]): LevelUpDelta =>
  ({ fromLevel, toLevel, featuresGained, subclassFeaturesGained: [] } as unknown as LevelUpDelta);

describe('countFeatsToPick', () => {
  const asi = feature('General', [4, 8, 12, 16]);

  it('zählt die Attributswerterhöhung je erreichter Stufe', () => {
    expect(countFeatsToPick(delta(3, 4, [asi]))).toBe(1);
    expect(countFeatsToPick(delta(3, 8, [asi]))).toBe(2);
    expect(countFeatsToPick(delta(4, 7, [asi]))).toBe(0);
  });

  it('zählt die Epische Gabe als Talentwahl, den Kampfstil nicht', () => {
    const features = [feature('Epic Boon', [19]), feature('Fighting Style', [19])];
    expect(countFeatsToPick(delta(18, 19, features))).toBe(1);
    expect(countFeatsToPick(delta(17, 18, features))).toBe(0);
  });

  it('addiert die bedingten Wahlen aus featUnlocks', () => {
    expect(countFeatsToPick(delta(3, 4, [asi]), 2)).toBe(3);
  });
});
