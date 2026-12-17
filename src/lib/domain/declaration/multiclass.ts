/**
 * Die Mehrklassen-Zeile einer dazukommenden Klasse als deklariertes Merkmal: so tragen sie
 * dieselben Rider und Wahl-Ketten wie jedes Klassenmerkmal, statt einer eigenen Senke.
 */
import { featureGrantSchema, isEmptyProficiencyGrant, type ProficiencyGrant } from '../../schemas/grants';
import { featureChoiceGrantSchema } from '../../schemas/featureChoice';
import type { DeclaredFeature } from '../declaredFeature';

export interface MulticlassSource {
  key: string;
  name: string;
  nameDe?: string;
  proficiencyGrantMulticlass?: ProficiencyGrant;
}

export function multiclassFeature(klass: MulticlassSource): DeclaredFeature | null {
  const g = klass.proficiencyGrantMulticlass;
  if (!g || isEmptyProficiencyGrant(g)) return null;
  const { choose, from } = g.skills;
  return {
    key: `${klass.key}_multiclass`,
    name: `Multiclass ${klass.name}`,
    nameDe: `Klassenkombination: ${klass.nameDe || klass.name}`,
    source: 'class',
    // Die Wahl läuft über `grantsChoice`: `skills.choose` wendet der Rider nicht an.
    grants: featureGrantSchema.parse({
      proficiencies: { ...g, savingThrows: [], skills: { fixed: g.skills.fixed, choose: 0, from: [] } },
    }),
    ...(choose > 0
      ? { grantsChoice: [featureChoiceGrantSchema.parse({ kind: 'skillProficiency', count: choose, skills: from })] }
      : {}),
  };
}
