/**
 * Der Lauf des Stufenaufstiegs: der Zustand, den die Schritte füllen, und die Schritte
 * selbst. Die Übergänge kommen aus `advance()` (steps.ts), das Dokument ist eine reine
 * Projektion des Zustands (`buildDoc`) — deterministische Schritte brauchen keine Aktion.
 */
import type { RulesContext } from '../../domain/rulesContext';
import { computeLevelUpDelta } from '../levelUp';
import { resolvePastChoices } from '../../domain/derived/characterFeatures';
import { type StepId, type AdvanceCtx, isCheckpoint, advance, effectsUntil, plannedCheckpoints, timelineIndex } from './steps';
import { buildDoc } from './doc';
import { sheetNoteLines } from './sheetNotes';
import { createLevelUpChoices } from './choices.svelte';
import { createLevelUpEffects, type LevelUpEffects } from './effects.svelte';
import { createLevelUpKnownSpells } from './knownSpells.svelte';
import { createRunSteps } from './runSteps';
import { levelUpInputs, presetFeatPicks } from './inputs';
import { slotTotal } from './featUnlocks';
import type { LevelUpInputs } from '../../schemas/levelLog';
import { emptyRunState, stepOf, type LevelUpRunState } from './runState';
import type { LevelUpDoc } from '../../schemas/levelUp';
import { inventoryAbilityEffects } from '../../domain/derived/effectiveAbilities';
import type { Character } from '../../schemas/characterSchema';
import { loadRulesContext } from '$lib/libraries/loadRulesContext';

export function createLevelUpRun(ctx: { character: Character }) {
  const st = $state<LevelUpRunState>(emptyRunState());

  // Ein Lauf rechnet gegen EINEN Stand der Bibliotheken; neu gelesen wird beim Start und nach
  // einer Inline-Anlage, sonst rechneten spätere Schritte gegen andere Daten als frühere.
  let rules: Promise<RulesContext> = loadRulesContext();
  /** Derselbe Stand, aufgelöst — die Ableitungen und die Vorschau rechnen gegen ihn. */
  let resolvedRules = $state.raw<RulesContext | null>(null);
  void rules.then((r) => { resolvedRules = r; });
  function reloadRules() {
    const next = (rules = loadRulesContext());
    void next.then((r) => { if (rules === next) resolvedRules = r; });
  }

  // Wahlen und Wirkungen lesen einander (Talent → Zauber-Zugang → Frage → Wirkung); die Getter
  // werten erst beim Zugriff aus.
  const choices = createLevelUpChoices({
    get delta() { return st.delta; },
    get subFeatures() { return effects.subFeatures; },
    get chosenFeats() { return st.chosenFeats; },
    get speciesTraits() { return effects.speciesTraits; },
    get baseAccess() { return effects.baseAccess; },
    get featAccess() { return effects.featAccess; },
    get answers() { return st.answers; },
    get skills() { return ctx.character.skills; },
    get saveProfs() { return ctx.character.saveProfs; },
    get tools() { return st.toolLib; },
  });

  const effects: LevelUpEffects = createLevelUpEffects({
    st, choices,
    get character() { return ctx.character; },
    get rules() { return resolvedRules; },
  });

  const knownSpells = createLevelUpKnownSpells({
    get character() { return ctx.character; },
    questions: () => [...choices.baseChoiceQs, ...choices.featChoiceQs, ...effects.decisions],
    answers: () => st.answers,
  });

  let runToken = 0;

  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

  $effect(() => {
    const c = ctx.character;
    const inventory = c.inventory ?? [];
    void rules.then((r) => {
      st.pastChoices = resolvePastChoices(c, r);
      st.abilityEffects = inventoryAbilityEffects(inventory, r);
    });
  });

  async function ensureSpellLib() {
    if (!st.spellLib.length) st.spellLib = (await rules).spells;
    return st.spellLib;
  }

  async function refreshRules() {
    reloadRules();
    st.spellLib = (await rules).spells;
  }

  const steps = createRunSteps({
    st, choices, effects,
    rules: () => rules,
    get character() { return ctx.character; },
  });

  /** Kapselt einen (ggf. mehrteiligen) async-Lauf mit Token-Guard und Fehler-Rücksprung. */
  async function runSegment(resume: StepId, body: (alive: () => boolean) => Promise<void>) {
    if (st.run.kind === 'running') return;
    st.reachedStep = resume;
    // Ein Neustart zählt den Token hoch — das verspätete Settle des alten Laufs fällt stumm durch.
    const myToken = ++runToken;
    st.run = { kind: 'running', step: resume };
    try {
      await body(() => myToken === runToken);
    } catch (e) {
      if (myToken === runToken) st.run = { kind: 'error', at: resume, message: msg(e) };
    }
  }

  function advCtx(): AdvanceCtx {
    return {
      delta: st.delta!,
      featsToPick: effects.featsToPick,
      styleWork: (effects.styleOffer?.allowance ?? 0) + (effects.styleOffer?.swaps ?? 0),
      // Die Pools zählen mit: sie stellen keine Frage, aber ohne sie hielte die Maschine
      // nicht an und der Picker käme nie auf den Schirm.
      baseChoices: choices.baseChoiceQs.length + st.optionPools.length,
      featChoices: choices.featChoiceQs.length,
    };
  }

  async function pipelineBody(from: StepId, alive: () => boolean) {
    let step = advance(from, advCtx());
    while (!isCheckpoint(step)) {
      await runStep(step);
      if (!alive()) return;
      st.reachedStep = step; // Schritt fertig → seine Änderungen werden im Dokument sichtbar
      step = advance(step, advCtx());
    }
    onEnterCheckpoint(step);
    st.reachedStep = step;
    st.run = { kind: 'paused', at: step };
  }

  async function runStep(step: StepId) {
    switch (step) {
      case 'base-delta':
        await ensureSpellLib();
        break;
      case 'declared-choices':
        await steps.runDeclaredChoices();
        break;
      case 'feature-effects':
        steps.initDecisions();
        break;
      case 'feat-links':
        steps.initFeatureChoices(choices.featChoiceQs);
        break;
    }
  }

  function clearFeatPicks() {
    st.chosenFeats = []; st.chosenStyles = []; st.styleSwaps = [];
  }

  function onEnterCheckpoint(step: StepId) {
    if (step === 'feat-choice') {
      clearFeatPicks();
      const token = runToken;
      void rules.then((r) => {
        st.featLib = r.feats;
        if (!st.preset || token !== runToken) return;
        Object.assign(st, presetFeatPicks(st.preset, r.feats, {
          slots: effects.featSlots,
          open: effects.featsToPick - slotTotal(effects.featSlots),
          styles: effects.styleOffer?.allowance ?? 0,
          swaps: effects.styleOffer?.swaps ?? 0,
          gainedAt: st.delta!.toLevel,
        }));
      });
    }
  }

  // Während eines Laufs der zuletzt ABGESCHLOSSENE Schritt. Die Wirkung einer Wahl gehört schon
  // vor „Weiter" ins Dokument — eine offene Subklassenwahl hat noch keine.
  const viewStep = $derived.by<StepId>(() => {
    const at = st.run.kind === 'running' ? st.reachedStep : stepOf(st.run);
    if (!st.delta || (at === 'subclass-choice' && !st.chosenSubclass)) return at;
    return effectsUntil(at, advCtx());
  });
  const doc = $derived.by<LevelUpDoc>(() => {
    if (!st.delta) return { fromLevel: 0, toLevel: 0, klasse: '', summary: '', changes: [] };
    return buildDoc({
      delta: st.delta,
      chosenSubclass: st.chosenSubclass, subFeatures: effects.subFeatures, declaredSpells: effects.declaredSpells,
      speciesTraits: effects.speciesTraits, speciesNotes: sheetNoteLines(effects.speciesNotes),
      validatedBase: effects.baseRiders, validatedFeats: effects.featRiders,
      answers: st.answers,
      hpBefore: { classes: ctx.character.classes, hpMax: ctx.character.hpMax, hpDiceTotal: ctx.character.hpDiceTotal, combatAdjustments: ctx.character.combatAdjustments, conScore: ctx.character.abilities.con, abilityEffects: st.abilityEffects, maxDice: effects.hp.maxDiceBefore },
      pickedCantrips: steps.gatherCantrips(), pickedLearned: steps.gatherLearned(),
      spellOf: steps.spellOf,
      chosenFeats: st.chosenFeats.map((f) => ({ key: f.key, name: f.nameDe, gainedAt: f.gainedAt, grants: f.grants })),
      styleOffer: effects.styleOffer, chosenStyles: st.chosenStyles, styleSwaps: st.styleSwaps,
      grantSources: choices.baseDeclared, choiceSources: choices.declaredSources, charLevelSpells: effects.charLevelSpells,
      baseChoiceQs: choices.baseChoiceQs, featChoiceQs: choices.featChoiceQs, gainedFeatures: effects.gainedFeatures,
      optionPools: st.optionPools, optionPicks: st.optionPicks,
      optionPicksBefore: ctx.character.optionPicks ?? [],
      hpPerLevelSources: effects.hp.sources, summaryLine: effects.summaryLine, featuresText: effects.featuresText, pins: st.pins,
      upTo: viewStep,
    });
  });

  return {
    st,
    choices,
    effects,
    knownSpells,
    get doc() { return doc; },
    get plannedSteps(): StepId[] { return st.delta ? plannedCheckpoints(advCtx()) : ['choose-class']; },
    ensureSpellLib,
    refreshRules,
    get rules() { return resolvedRules; },
    /** Was dieser Lauf gefragt und beantwortet bekam, fürs Protokoll. */
    inputs(hpRolls: Record<string, number[]>): LevelUpInputs {
      return levelUpInputs(st, [...choices.baseChoiceQs, ...choices.featChoiceQs, ...effects.decisions], hpRolls);
    },

    start(classIndex: number, targetLevel: number, newClass?: { sourceKey: string; name: string }, preset: LevelUpInputs | null = null) {
      if (st.run.kind === 'running') return;
      st.preset = preset;
      st.chosenSubclass = null; st.answers = { ...preset?.answers };
      st.optionPools = []; st.optionPicks = []; st.toolLib = []; st.pins = [...(preset?.pins ?? [])];
      clearFeatPicks();

      runSegment('choose-class', async (alive) => {
        reloadRules();
        st.spellLib = [];
        const d = computeLevelUpDelta(ctx.character, classIndex, await rules, targetLevel, newClass);
        if (!alive()) return;
        st.delta = d;
        const sub = preset?.subclass;
        if (sub && d.subclassOptions.some((o) => o.key === sub.key)) st.chosenSubclass = { ...sub };
        if (d.atLevelCap) {
          st.run = { kind: 'error', at: 'choose-class', message: 'Diese Klasse ist bereits auf Stufe 20.' };
          return;
        }
        if (d.isHomebrew) {
          st.run = {
            kind: 'error', at: 'choose-class',
            message: 'Stufenaufstieg ist nur mit hinterlegter Klassen-Progression möglich — für diese Klasse gibt es keine Progressionsdaten.',
          };
          return;
        }
        await pipelineBody('choose-class', alive);
      });
    },

    resume(from: StepId): Promise<void> {
      if (!st.delta) return Promise.resolve();
      return runSegment(from, (alive) => pipelineBody(from, alive));
    },

    /** Die Wahl links, noch ohne „Weiter". */
    previewSubclass(key: string, name: string) {
      if (st.delta) st.chosenSubclass = { key, name };
    },

    chooseSubclass(key: string, name: string) {
      if (!st.delta) return;
      st.chosenSubclass = { key, name };
      runSegment('subclass-choice', (alive) => pipelineBody('subclass-choice', alive));
    },

    /**
     * Zurück zu einem früheren Checkpoint. Der Zustand bleibt stehen — „Weiter" rechnet die
     * folgenden Schritte neu, und wo ein Schritt seine Wahl neu aufsetzt, ist sie dann weg.
     */
    backTo(step: StepId) {
      if (st.run.kind === 'running' || !isCheckpoint(step)) return;
      // Der Talent-Checkpoint setzt seine Wahl beim Betreten neu auf; bliebe sie bis dahin
      // stehen, rechnete die Vorschau mit Talenten, die sie nicht mehr zeigt.
      if (timelineIndex(step) < timelineIndex('feat-choice')) clearFeatPicks();
      st.reachedStep = step;
      st.run = { kind: 'paused', at: step };
    },

    destroy() { runToken++; },
  };
}

export type LevelUpRun = ReturnType<typeof createLevelUpRun>;
