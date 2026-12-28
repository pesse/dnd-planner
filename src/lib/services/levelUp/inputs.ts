/** Die Eingaben eines Laufs fürs Protokoll — und zurück in einen neuen Lauf. */
import type { OptionPick } from '../../schemas/characterSchema';
import type { LevelUpInputs } from '../../schemas/levelLog';
import type { LevelUpQuestion } from '../../schemas/levelUp';
import type { FeatEntry } from '../../domain/feats';
import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
import { hasAnswer } from './answers';
import { chosenFeatOf, type ChosenFeat } from './features';
import type { CategorySlot } from './featUnlocks';
import type { LevelUpRunState } from './runState';

type RecordedState = Pick<LevelUpRunState,
  'chosenSubclass' | 'answers' | 'optionPools' | 'optionPicks' | 'chosenFeats' | 'chosenStyles' | 'styleSwaps' | 'pins'>;

const picksOf = (picks: readonly OptionPick[], pools: readonly OptionPoolOffer[]): OptionPick[] =>
  picks.filter((p) => pools.some((o) => o.featureKey === p.sourceKey));

/** Nur Antworten auf `questions`: nach einem Rückschritt liegen noch welche verworfener Zweige da. */
export function levelUpInputs(
  st: RecordedState,
  questions: readonly LevelUpQuestion[],
  hpRolls: Record<string, number[]>,
): LevelUpInputs {
  const answers = Object.fromEntries(
    questions.filter((q) => hasAnswer(st.answers[q.id])).map((q) => [q.id, st.answers[q.id]]),
  );
  return {
    ...(st.chosenSubclass ? { subclass: st.chosenSubclass } : {}),
    answers,
    optionPicks: picksOf(st.optionPicks, st.optionPools),
    feats: st.chosenFeats.map((f) => ({ key: f.key, name: f.name, ...(f.slot ? { slot: f.slot } : {}) })),
    styles: st.chosenStyles,
    styleSwaps: st.styleSwaps.filter((s) => s.from && s.to),
    pins: st.pins,
    hpRolls: answers['hp_method'] === 'roll' ? hpRolls : {},
  };
}

/** Die vorbelegten Wahlen der angebotenen Pools; ohne Vorbelegung bleibt der Bestand. */
export function presetOptionPicks(
  preset: LevelUpInputs,
  pools: readonly OptionPoolOffer[],
  current: readonly OptionPick[],
): OptionPick[] {
  const mine = picksOf(preset.optionPicks, pools);
  return [...current.filter((p) => !mine.some((m) => m.sourceKey === p.sourceKey)), ...mine];
}

export interface FeatRoom {
  slots: readonly CategorySlot[];
  /** Talentwahlen ohne Kategorie. */
  open: number;
  styles: number;
  swaps: number;
  gainedAt: number;
}

/**
 * Nie mehr als angeboten: ein überzähliges Talent hat im Picker keinen Platz, ließe sich nicht
 * abwählen und hielte „Weiter" gesperrt.
 */
export function presetFeatPicks(
  preset: LevelUpInputs,
  library: readonly FeatEntry[],
  room: FeatRoom,
): { chosenFeats: ChosenFeat[]; chosenStyles: string[]; styleSwaps: { from: string; to: string }[] } {
  const roomFor = (slot: string | undefined) =>
    slot ? (room.slots.find((s) => s.category === slot)?.count ?? 0) : room.open;
  const chosenFeats: ChosenFeat[] = [];
  for (const f of preset.feats) {
    const entry = library.find((e) => (f.key ? e.sourceKey === f.key : e.name === f.name));
    if (entry && chosenFeats.filter((c) => c.slot === f.slot).length < roomFor(f.slot))
      chosenFeats.push(chosenFeatOf(entry, room.gainedAt, f.slot));
  }
  return {
    chosenFeats,
    chosenStyles: preset.styles.slice(0, room.styles),
    styleSwaps: preset.styleSwaps.slice(0, room.swaps).map((s) => ({ ...s })),
  };
}
