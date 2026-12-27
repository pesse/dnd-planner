/** Was der Talent-Checkpoint anbietet: beschränkte Talentwahlen und Kampfstile. */
import { featuresUpTo } from '../../domain/core/classProgression';
import { FIGHTING_STYLE_CATEGORY, featCategoryOptions } from '../../domain/derived/fightingStyle';
import { classOf, type RulesContext } from '../../domain/rulesContext';
import type { LedgerAnswerEntry } from '../../domain/declaration/ledgerAnswers';
import type { OptionPick } from '../../schemas/characterSchema';
import type { LevelUpQuestion } from '../../schemas/levelUp';
import type { LevelUpDelta } from '../levelUp';
import { featureChoiceChanges } from './changes';
import { featUnlocks, type CategorySlot, type LevelUpStyleOffer } from './featUnlocks';

export interface UnlockedFeatsParams {
  delta: LevelUpDelta;
  rules: RulesContext;
  subclassKey: string;
  ownedFeats: readonly string[];
  ledger: readonly LedgerAnswerEntry[];
  picksBefore: readonly OptionPick[];
  picks: readonly OptionPick[];
  questions: LevelUpQuestion[];
  answers: Record<string, string | string[]>;
}

/**
 * Gezählt über ALLE Merkmale bis zur Zielstufe, nicht nur die neuen — eine Pool-Wahl schaltet
 * die Wahl eines längst vorhandenen Merkmals frei.
 */
export function unlockedFeats(p: UnlockedFeatsParams): { featSlots: CategorySlot[]; styleOffer: LevelUpStyleOffer | null } {
  const { delta, rules } = p;
  const features = [delta.sourceKey, p.subclassKey].flatMap((key) => {
    const prog = classOf(rules, key);
    return prog ? featuresUpTo(prog, delta.toLevel) : [];
  });
  // Die Antworten DIESES Laufs zuerst: `pickAnswer` nimmt die erste passende.
  const answered = featureChoiceChanges(p.questions, p.answers, new Map(), delta.toLevel, 'assemble-decisions')
    .flatMap((c) => (c.target === 'featureChoice' ? [{ sourceKey: c.sourceKey, choice: c.choice }] : []));
  const unlocks = featUnlocks(
    features, delta,
    { ledger: p.ledger, picks: p.picksBefore },
    { ledger: [...answered, ...p.ledger], picks: p.picks },
  );
  if (!unlocks.fightingStyle && !unlocks.styleSwaps) return { featSlots: unlocks.conditional, styleOffer: null };
  const options = featCategoryOptions(rules.feats, FIGHTING_STYLE_CATEGORY);
  const owned = options.filter((o) => p.ownedFeats.includes(o.sourceKey));
  return {
    featSlots: unlocks.conditional,
    styleOffer: { allowance: unlocks.fightingStyle, swaps: owned.length ? unlocks.styleSwaps : 0, options, owned },
  };
}
