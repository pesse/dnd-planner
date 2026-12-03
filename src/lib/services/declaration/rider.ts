/** Rider-Gerüst eines deklarierten Merkmals: alles leer bis auf die Identität. */
import type { FeatureRider } from '../../schemas/levelUp';
import type { FeatureSource } from '../../domain/declaredFeature';

export function emptyRider(f: { key?: string; name: string; source?: FeatureSource }): FeatureRider {
  return {
    featureName: f.name,
    featureKey: f.key ?? '',
    // Aus dem Merkmal, nicht pauschal 'class' — der Default machte die Fehletikettierung
    // eines Talent-Riders unsichtbar.
    source: f.source ?? 'class',
    grantedSpells: [],
    extraCantrips: 0,
    extraPreparedCount: 0,
    expertiseSkills: [],
    skillsOrExpertise: [],
    proficiencies: { skills: [], tools: [], weapons: [], armor: [], languages: [], savingThrows: [] },
    abilityScoreIncrease: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    abilityScoreMax: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
  };
}
