/**
 * Was ein Aufstiegs-Lauf sich merkt: Eingaben des Spielers, geladene Bibliotheken und der
 * Stand der Maschine. Was daraus folgt, gehört nach `effects.svelte.ts`, nicht hierher.
 */
import type { PastChoice } from '../../domain/derived/characterFeatures';
import type { LevelUpDelta } from '../levelUp';
import type { OptionPoolOffer } from '../../domain/declaration/optionPool';
import type { WornAbilityEffect } from '../../domain/derived/effectiveAbilities';
import type { OptionPick } from '../../schemas/characterSchema';
import type { LevelUpInputs } from '../../schemas/levelLog';
import type { FeatEntry } from '../../domain/feats';
import type { ToolItem } from '../../domain/declaration/toolProficiency';
import type { SpellInfo } from '../../domain/spells';
import type { ChosenFeat } from './features';
import type { StepId } from './steps';
import type { PerLevelSource } from '../../domain/derived/perLevelEffects';

export interface HpPerLevelSource extends PerLevelSource {
  /** Trug der Charakter schon vor dem Aufstieg — dann deckt das TP-Maximum die alten Stufen ab. */
  owned: boolean;
}

/** `running` und `error` tragen den Schritt selbst — dorthin fällt ein Abbruch oder Fehler zurück. */
export type RunPhase =
  | { kind: 'idle' }
  | { kind: 'running'; step: StepId }
  | { kind: 'paused'; at: StepId }
  | { kind: 'error'; at: StepId; message: string };

/** Der Schritt, den die aktuelle Ansicht zeigt — `idle` liegt vor jedem Lauf an `choose-class`. */
export function stepOf(run: RunPhase): StepId {
  switch (run.kind) {
    case 'idle': return 'choose-class';
    case 'running': return run.step;
    case 'paused': return run.at;
    case 'error': return run.at;
  }
}

/** Sichtbarer Checkpoint: während eines Laufs ist keiner sichtbar, ein Fehler zeigt seinen. */
export function isPausedAt(run: RunPhase, step: StepId): boolean {
  return run.kind !== 'running' && stepOf(run) === step;
}

export interface LevelUpRunState {
  run: RunPhase;
  delta: LevelUpDelta | null;
  /** Die Eingaben eines protokollierten Aufstiegs, der neu bearbeitet wird; Schritte setzen ihre Wahl daraus auf. */
  preset: LevelUpInputs | null;
  chosenSubclass: { key: string; name: string } | null;
  answers: Record<string, string | string[]>;
  /** Pools, die dieser Aufstieg wachsen lässt oder offen vorfindet — sonst leer. */
  optionPools: OptionPoolOffer[];
  /**
   * Arbeitskopie der GANZEN Pool-Liste des Charakters, nicht nur der gezeigten: `poolPicks`
   * schneidet daraus, und der Picker schreibt über denselben Weg wie am Bogen.
   */
  optionPicks: OptionPick[];
  chosenFeats: ChosenFeat[];
  /** Talent-Keys der neuen Kampfstile. */
  chosenStyles: string[];
  styleSwaps: { from: string; to: string }[];
  pins: string[];
  // Pro Schritt hochgezählt, damit Teilschritte im Dokument erscheinen, bevor der Lauf endet.
  reachedStep: StepId;
  spellLib: readonly SpellInfo[];
  featLib: readonly FeatEntry[];
  /** Die Optionen der Werkzeug-Wahl; leer lässt sie auf Freitext zurückfallen. */
  toolLib: ToolItem[];
  // Wahlen früherer Stufen: die Zauberliste einer damals gewählten Option hängt daran
  // (`optionSpellNames`).
  pastChoices: PastChoice[];
  /** Leer, bis die Gegenstands-Bibliothek gelesen ist — bis dahin gilt der Grundwert. */
  abilityEffects: WornAbilityEffect[];
}

export function emptyRunState(): LevelUpRunState {
  return {
    run: { kind: 'idle' },
    delta: null,
    preset: null,
    chosenSubclass: null,
    answers: {},
    optionPools: [],
    optionPicks: [],
    chosenFeats: [],
    chosenStyles: [],
    styleSwaps: [],
    pins: [],
    reachedStep: 'choose-class',
    spellLib: [],
    featLib: [],
    toolLib: [],
    pastChoices: [],
    abilityEffects: [],
  };
}
