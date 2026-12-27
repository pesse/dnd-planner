/**
 * Das gemeinsame Änderungs-Dokument — eine reine Projektion des aktuellen Zustands, kein
 * zweiter Zustand. Die Komponente hält es als `$derived`, das Protokoll ist damit eine Sicht.
 */
import type { LevelUpDelta } from '../levelUp';
import type { Change, FeatureRider, LevelUpDoc, LevelUpQuestion } from '../../schemas/levelUp';
import type { AnalysisChoice, GainedFeature } from '../../domain/core/analysisTypes';
import { declaredGrantChanges, type DeclaredGrantSource } from '../../domain/declaration/grants';
import { type DeclaredChoiceSource } from '../../domain/declaration/optionList';
import { characterPropertyAnswerChanges } from '../../domain/core/characterProperties';
import type { FeatureGrant } from '../../schemas/grants';
import type { SpellGrantSource } from '../../domain/core/grantedSpells';
import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
import type { OptionPick } from '../../schemas/characterSchema';
import type { Trait } from '../../schemas/species';
import { answerValues } from './answers';
import { stepReached, type StepId } from './steps';
import type { LevelUpStyleOffer } from './featUnlocks';
import { declaredSpellChanges, type DeclaredSpells, type ValidatedRiders } from './spells';
import {
  baseDeltaChanges,
  classFeaturesChanges,
  decisionChanges,
  featChanges,
  fightingStyleChanges,
  featureChoiceChanges,
  featureSpellChanges,
  optionPoolChanges,
  riderChanges,
  riderGrantChanges,
  subclassChanges,
  speciesTraitChanges,
  speciesTraitsTextChanges,
  STEP_ORDER,
} from './changes';
import { hitPointChanges, type HpBefore } from './hitPoints';
import type { HpPerLevelSource } from './runState';

export interface DocInput {
  delta: LevelUpDelta;
  chosenSubclass: { key: string; name: string } | null;
  subFeatures: GainedFeature[];            // NUR die Subklassen-Merkmale (für Info-Einträge)
  /** Speziesmerkmale, deren Charakterstufe dieser Aufstieg erreicht. */
  speciesTraits: Trait[];
  /** Ihre Bogenzeilen — sie gehen in die Volksmerkmale, nicht in `featuresText`. */
  speciesNotes: string[];
  /** Deterministisch gelesene, immer-vorbereitete Zauberlisten (Kreissprüche, Domäne …). */
  declaredSpells: DeclaredSpells;
  /**
   * Zauber der Merkmale, deren Stufentabelle an der CHARAKTERstufe hängt (Spezies, Talente) —
   * getrennt von `declaredSpells`, wo die KLASSENstufe gilt. Im Mehrklassen-Fall verschieden.
   */
  charLevelSpells: DeclaredSpells;
  validatedBase: ValidatedRiders;
  validatedFeats: ValidatedRiders;
  answers: Record<string, string | string[]>;
  hpBefore: HpBefore;
  pickedCantrips: { key: string; name: string }[];
  pickedLearned: { key: string; name: string; level: number }[];
  /** `spell.key` → Name + Grad, für Zauber-Antworten, die nur den Key tragen. */
  spellOf: (key: string) => { name: string; level: number } | undefined;
  chosenFeats: { key: string; name: string; gainedAt: number; grants?: FeatureGrant }[];
  styleOffer: LevelUpStyleOffer | null;
  chosenStyles: string[];
  styleSwaps: { from: string; to: string }[];
  /**
   * Quelle der Grants, die der Rider nicht ausdrücken kann. Ungefiltert, also auch die
   * Merkmale, die aus der Merkmalsstrecke gefallen sind.
   */
  grantSources: DeclaredGrantSource[];
  /**
   * Deklarierte Wahlen BEIDER Checkpoints, deren Antwort keinen Rider erzeugt
   * (Grundeigenschaften). Zweite Liste neben `grantSources`, weil `chosenFeats` nur
   * `grants` trägt, nicht die Wahl-Deklaration.
   */
  choiceSources: DeclaredChoiceSource[];
  baseChoiceQs: LevelUpQuestion[];
  featChoiceQs: LevelUpQuestion[];
  /** Die im Aufstieg GEZEIGTEN Pools; nur sie dürfen geschrieben werden. */
  optionPools: OptionPoolOffer[];
  optionPicks: OptionPick[];
  /** Der Bestand am Charakter — ohne ihn wäre jede unveränderte Liste eine Änderung. */
  optionPicksBefore: readonly OptionPick[];
  gainedFeatures: GainedFeature[];
  hpPerLevelSources: HpPerLevelSource[];
  summaryLine: string;
  featuresText: string;
  /** Keys neuer Merkmale, die auf den Bogen sollen. */
  pins: readonly string[];
  upTo?: StepId; // aktueller Phasenstand: nur Änderungen bereits gelaufener Schritte aufnehmen
}

const stepIndex = (step: string): number => (STEP_ORDER as readonly string[]).indexOf(step);

/** Vor den ersten Eintrag eines späteren Schritts, damit die Reihenfolge-Invariante hält. */
function insertByStep(changes: Change[], extra: readonly Change[]): void {
  for (const c of extra) {
    const at = changes.findIndex((x) => stepIndex(x.step) > stepIndex(c.step));
    changes.splice(at < 0 ? changes.length : at, 0, c);
  }
}

/**
 * Die Builder werden in kanonischer STEP_ORDER konkateniert — damit ist die
 * Reihenfolge-Invariante (classFeaturesText 'replace' zuletzt) strukturell garantiert
 * und ein erneut ausgeführter Schritt ersetzt nur seine eigenen Einträge.
 */
export function buildDoc(p: DocInput): LevelUpDoc {
  const nameOf = (key: string): string => p.spellOf(key)?.name ?? key;
  // Kanonische (englische) Antwort — dieselbe Ableitung, die `featureChoiceChanges` benutzt.
  const answerOf = (id: string): string => {
    const q = [...p.baseChoiceQs, ...p.featChoiceQs].find((x) => x.id === id);
    return q ? answerValues(q, p.answers[id], nameOf) : '';
  };
  const pins = new Set(p.pins);
  const gainedAtByKey = new Map<string, number>();
  for (const f of [...p.gainedFeatures, ...p.subFeatures]) if (f.key) gainedAtByKey.set(f.key, f.gainedAt);
  for (const f of p.chosenFeats) if (f.key) gainedAtByKey.set(f.key, f.gainedAt);
  for (const t of p.speciesTraits) if (t.key) gainedAtByKey.set(t.key, t.gainedAt ?? 1);

  const changes: Change[] = [
    ...baseDeltaChanges(p.delta, pins),
    ...speciesTraitChanges(p.speciesTraits, pins),
    ...subclassChanges(p.chosenSubclass, p.subFeatures, pins),
    ...optionPoolChanges(p.optionPools, p.optionPicks, p.optionPicksBefore),
    ...declaredSpellChanges(p.declaredSpells),
    ...declaredSpellChanges(p.charLevelSpells, 'ongoing-effects'),
    ...riderChanges(p.validatedBase, 'feature-effects'),
    ...declaredGrantChanges(p.grantSources, { step: 'feature-effects', source: 'class-feature' }),
    ...decisionChanges({ delta: p.delta, pickedCantrips: p.pickedCantrips, pickedLearned: p.pickedLearned }),
    ...featureChoiceChanges(p.baseChoiceQs, p.answers, gainedAtByKey, p.delta.toLevel, 'assemble-decisions', nameOf),
    // Grundeigenschaften: der einzige Wahl-Typ ohne Rider, also braucht er hier seine eigene
    // Zeile. Beide Checkpoints in einem Aufruf — die Antwort-id trennt sie ohnehin.
    ...characterPropertyAnswerChanges(p.choiceSources, answerOf, { step: 'assemble-decisions', source: 'feature' }),
    ...featureSpellChanges(p.baseChoiceQs, p.answers, 'assemble-decisions', p.spellOf),
    ...featChanges(p.chosenFeats),
    ...fightingStyleChanges(p.styleOffer, p.chosenStyles, p.styleSwaps, p.delta.toLevel),
    ...riderChanges(p.validatedFeats, 'feat-effects'),
    ...declaredGrantChanges(p.chosenFeats, { step: 'feat-effects', source: 'feat' }),
    ...featureChoiceChanges(p.featChoiceQs, p.answers, gainedAtByKey, p.delta.toLevel, 'feat-effects', nameOf),
    ...featureSpellChanges(p.featChoiceQs, p.answers, 'feat-effects', p.spellOf),
    ...speciesTraitsTextChanges(p.speciesNotes),
    ...classFeaturesChanges(p.featuresText),
  ];
  const visible = p.upTo ? changes.filter((c) => stepReached(p.upTo!, c.step)) : changes;
  // Die TP brauchen den KON-Endstand, also alle übrigen Änderungen. Bewusst nach dem Filter:
  // sie stehen ab der Klassenwahl da, bis zur Entscheidung mit dem Durchschnitt.
  insertByStep(visible, hitPointChanges({ delta: p.delta, answers: p.answers, before: p.hpBefore, sources: p.hpPerLevelSources, others: visible }));
  return { fromLevel: p.delta.fromLevel, toLevel: p.delta.toLevel, klasse: p.delta.klasseName, summary: p.summaryLine, changes: visible };
}

