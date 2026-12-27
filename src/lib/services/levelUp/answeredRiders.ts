/** Die Rider einer Merkmalsliste: rein aus den Deklarationen der Bibliothek und den Antworten darauf. */
import { abilityIncreaseRiders } from '../../domain/declaration/abilityIncrease';
import { expertiseRiders } from '../../domain/declaration/expertise';
import { declaredGrantRiders } from '../../domain/declaration/grants';
import { languageRiders } from '../../domain/declaration/languages';
import { optionListRiders } from '../../domain/declaration/optionList';
import { savingThrowProficiencyRiders } from '../../domain/declaration/savingThrowProficiency';
import { skillProficiencyRiders } from '../../domain/declaration/skillProficiency';
import { toolProficiencyRiders } from '../../domain/declaration/toolProficiency';
import type { DeclaredFeature } from '../../domain/declaredFeature';
import type { SpellInfo } from '../../domain/spells';
import { validateRiderSpells, type ValidatedRiders } from './spells';

/**
 * `declaredGrantRiders` steht getrennt neben den Wahl-Ridern, weil die Rider einer Zweigwahl
 * die Grants der GEWÄHLTEN OPTION tragen und das unbedingte `grants` des Merkmals nicht
 * ersetzen dürfen.
 */
export function answeredRiders(
  features: DeclaredFeature[],
  answerOf: (choiceId: string) => string,
  optionLevel: number,
  library: readonly SpellInfo[],
  klasseName: string,
): ValidatedRiders {
  return validateRiderSpells([
    ...declaredGrantRiders(features),
    ...optionListRiders(features, answerOf, optionLevel),
    ...expertiseRiders(features, answerOf),
    ...skillProficiencyRiders(features, answerOf),
    ...savingThrowProficiencyRiders(features, answerOf),
    ...languageRiders(features, answerOf),
    ...toolProficiencyRiders(features, answerOf),
    ...abilityIncreaseRiders(features, answerOf),
  ], library, klasseName);
}
