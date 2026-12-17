/** SRD 5.2, Klassenkombination: 13 im Hauptattribut der neuen UND jeder bisherigen Klasse. */
import { ABILITY_KEYS, ABILITY_LABEL_BY_NAME, ABILITY_NAMES, type AbilityName, type AbilityScores } from '../../schemas/abilities';
import type { ClassOverview } from '../../schemas/classProgression';

export const MULTICLASS_MIN_SCORE = 13;

export interface PrerequisiteClass {
  nameDe?: string;
  name: string;
  overview?: Pick<ClassOverview, 'primaryAbilities' | 'primaryJoin'>;
}

const scoreOf = (scores: AbilityScores, a: AbilityName): number => scores[ABILITY_KEYS[ABILITY_NAMES.indexOf(a)]];

/** „Stärke oder Geschicklichkeit 13“; null, wenn erfüllt oder die Klasse kein Hauptattribut nennt. */
function gapOf(c: PrerequisiteClass, scores: AbilityScores): string | null {
  const abilities = c.overview?.primaryAbilities ?? [];
  if (!abilities.length) return null;
  const and = c.overview?.primaryJoin === 'and';
  const ok = (a: AbilityName) => scoreOf(scores, a) >= MULTICLASS_MIN_SCORE;
  if (and ? abilities.every(ok) : abilities.some(ok)) return null;
  const labels = abilities.map((a) => ABILITY_LABEL_BY_NAME[a]).join(and ? ' und ' : ' oder ');
  return `${c.nameDe || c.name}: ${labels} ${MULTICLASS_MIN_SCORE}`;
}

/** Je nicht erfüllte Klasse eine Zeile, die neue zuerst; leer = erfüllt. */
export function multiclassPrerequisiteGaps(
  newClass: PrerequisiteClass,
  currentClasses: readonly PrerequisiteClass[],
  scores: AbilityScores,
): string[] {
  return [newClass, ...currentClasses].map((c) => gapOf(c, scores)).filter((g): g is string => g !== null);
}
