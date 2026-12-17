/** Die Merkmalsliste im Überblick des Wizards. */
import type { DeclaredFeature, FeatureSource } from '../../domain/declaredFeature';

export interface ReviewFeature {
  id: string;
  name: string;
  text: string;
  note: string;
}

/**
 * Der Bibliotheks-Key allein ist keine Id: ein wiederholbares Talent steht mehrfach in der Liste
 * (Mensch-Akolyth mit Eingeweihter der Magie ×2), und ein doppelter Key bricht das `{#each}`.
 */
export function reviewFeatures(declared: readonly DeclaredFeature[], sourceLabel: Record<FeatureSource, string>): ReviewFeature[] {
  return declared.map((f, i) => ({
    id: `${f.key ?? f.source}#${i}`,
    name: f.nameDe || f.name,
    text: f.descDe || f.desc || '',
    note: sourceLabel[f.source],
  }));
}
