/**
 * Was die Eingaben eines Aufstiegs bewirken: reine Ableitung aus Delta, Antworten und
 * Regelstand. Als gespeicherter Zustand hinkte die Vorschau der Wahl bis zum „Weiter" nach.
 */
import type { GainedFeature } from '../../domain/core/analysisTypes';
import type { RulesContext } from '../../domain/rulesContext';
import type { Character } from '../../schemas/characterSchema';
import type { FeatureNote, LevelUpQuestion } from '../../schemas/levelUp';
import type { Trait } from '../../schemas/species';
import { totalLevel } from '../../schemas/classLevelText';
import { forClassFeaturesField } from '../../domain/declaredFeature';
import { declaredSpeciesFeatures } from '../../domain/derived/characterFeatures';
import { isSpellAccessFeature } from '../../domain/declaration/casting';
import { featInstances, nextFeatSourceId } from '../../domain/declaration/featInstances';
import {
  optionListNoteLines, optionSpellNames, unredactedChoiceFeatures, withoutDeclaredChoiceFeatures,
} from '../../domain/declaration/optionList';
import {
  spellAccessGrantOf, spellAccessNoteLines, withoutSpellAccessFeatures, type SpellAccessGrant,
} from '../../domain/spellcasting/access';
import { declarationGapLines } from '../declarationGap';
import type { LevelUpDelta } from '../levelUp';
import type { LevelUpChoices } from './choices.svelte';
import {
  classAccessGrants, computeSubclassFeatures, featToGainedFeature, gainedFeaturesFor, speciesNoteFeatures,
  speciesTraitsGained, subclassFeaturesForFlow,
} from './features';
import { slotTotal, type CategorySlot, type LevelUpStyleOffer } from './featUnlocks';
import { hpSourcesOf, type HpSources } from './hpSources';
import { buildDecisions, countFeatsToPick } from './questions';
import { answeredRiders } from './answeredRiders';
import type { LevelUpRunState } from './runState';
import { fallbackSheetNotes, sheetNoteLines } from './sheetNotes';
import { noDeclaredSpells, resolveDeclaredSpells, resolveSpellNames, type DeclaredSpells, type ValidatedRiders } from './spells';
import { unlockedFeats } from './unlockedFeats';

export interface EffectSources {
  st: LevelUpRunState;
  character: Character;
  choices: LevelUpChoices;
  rules: RulesContext | null;
}

const noRiders = (): ValidatedRiders => ({ riders: [], flagged: [], grantedCantrips: [], grantedPrepared: [] });

export function createLevelUpEffects(src: EffectSources) {
  const { st } = src;

  /** Ohne Delta oder Regelstand gibt es nichts zu rechnen — dann gilt der Leerwert. */
  function withRules<T>(empty: T, compute: (delta: LevelUpDelta, rules: RulesContext) => T): T {
    return st.delta && src.rules ? compute(st.delta, src.rules) : empty;
  }

  /** Die CHARAKTERstufe vor und nach dem Aufstieg — an ihr hängen Speziesmerkmale und Talente. */
  const charLevelBefore = $derived(totalLevel(src.character.classes));
  const charLevel = $derived(charLevelBefore + (st.delta ? st.delta.toLevel - st.delta.fromLevel : 0));

  const subFeatures = $derived(withRules<GainedFeature[]>([], (d, rules) =>
    st.chosenSubclass ? computeSubclassFeatures(st.chosenSubclass.key, d.fromLevel, d.toLevel, rules) : []));
  const gainedFeatures = $derived(st.delta ? [...gainedFeaturesFor(st.delta), ...subclassFeaturesForFlow(subFeatures)] : []);
  const speciesTraits = $derived(withRules<Trait[]>([], (_, rules) =>
    speciesTraitsGained(src.character.species, charLevelBefore, charLevel, rules)));

  const baseAccess = $derived(withRules<SpellAccessGrant[]>([], (d, rules) =>
    classAccessGrants(d, rules, st.chosenSubclass?.key)));
  // Die Instanz-Id kommt aus dem BESTAND — ein zweites Eingeweihter der Magie ist eine eigene
  // Quelle, und seine Zauber dürfen nicht in die Kontingente des ersten fallen.
  const featAccess = $derived(withRules<SpellAccessGrant[]>([], (_, rules) =>
    st.chosenFeats
      .filter(isSpellAccessFeature)
      .map((f) => spellAccessGrantOf(f, {
        gainedAt: f.gainedAt,
        sourceId: nextFeatSourceId(src.character, f.key, f.gainedAt, rules),
      }))
      .filter((g): g is SpellAccessGrant => g !== null)));

  const declaredSpells = $derived<DeclaredSpells>(st.delta
    ? resolveDeclaredSpells(
        [...st.delta.featuresGained, ...st.delta.subclassFeaturesGained, ...subFeatures],
        st.delta.toLevel, st.spellLib, st.delta.klasseName,
      )
    : noDeclaredSpells());

  // Eigene Liste neben `declaredSpells`, weil `declaredSpellGrants` genau EINE Stufe filtert:
  // am Klassenmerkmal die Klassen-, am Trait oder Talent die CHARAKTERstufe (Elfenlinie 1/3/5).
  const charLevelSpells = $derived(withRules<DeclaredSpells>(noDeclaredSpells(), (d, rules) => {
    const species = declaredSpeciesFeatures(src.character.species, charLevel, rules);
    // Die Zweigwahl der ERSCHAFFUNG (Elfenabstammung) wird nicht erneut gestellt, ihre
    // Antwort steht am Charakter.
    const storedChoiceOf = (f: { key?: string }) => st.pastChoices.find((p) => p.featureKey === f.key)?.choice ?? '';
    return resolveSpellNames(
      optionSpellNames(species, storedChoiceOf, charLevel), st.spellLib, d.klasseName,
      resolveDeclaredSpells([...species, ...src.choices.featDeclared], charLevel, st.spellLib, d.klasseName),
    );
  }));

  const answerOf = (id: string) => src.choices.optionAnswer(id);
  // Die Stufe einer Options-Zauberliste: am Klassenmerkmal die KLASSEN-, am Talent die CHARAKTERstufe.
  const baseRiders = $derived(st.delta
    ? answeredRiders(src.choices.baseDeclared, answerOf, st.delta.toLevel, st.spellLib, st.delta.klasseName) : noRiders());
  const featRiders = $derived(st.delta
    ? answeredRiders(src.choices.featDeclared, answerOf, charLevel, st.spellLib, st.delta.klasseName) : noRiders());

  const decisions = $derived<LevelUpQuestion[]>(
    st.delta ? buildDecisions(st.delta, baseRiders.riders, { klasseName: st.delta.klasseName }) : []);

  const ownedFeats = $derived(withRules<string[]>([], (_, rules) =>
    featInstances(src.character.features, src.character.backgroundRef, rules).map((i) => i.featureKey)));
  const unlocked = $derived(withRules<{ featSlots: CategorySlot[]; styleOffer: LevelUpStyleOffer | null }>(
    { featSlots: [], styleOffer: null },
    (delta, rules) => unlockedFeats({
      delta, rules, ownedFeats,
      subclassKey: st.chosenSubclass?.key || delta.subclassKey,
      ledger: src.character.features ?? [],
      picksBefore: src.character.optionPicks ?? [],
      picks: st.optionPicks,
      questions: src.choices.baseChoiceQs,
      answers: st.answers,
    }),
  ));
  const featsToPick = $derived(st.delta ? countFeatsToPick(st.delta, slotTotal(unlocked.featSlots)) : 0);

  const hp = $derived(withRules<HpSources>({ sources: [], maxDiceBefore: undefined }, (d, rules) =>
    hpSourcesOf(src.character, rules, [
      ...gainedFeatures.map((f) => ({ key: f.key ?? '', name: f.nameDe || f.name, grants: f.grants, classKey: d.sourceKey })),
      ...[...speciesTraits, ...st.chosenFeats].map((f) => ({ key: f.key ?? '', name: f.nameDe || f.name, grants: f.grants })),
    ])));

  const flagged = $derived([...new Set([
    ...declaredSpells.flagged, ...baseRiders.flagged, ...featRiders.flagged, ...charLevelSpells.flagged,
  ])]);

  /** Merkmale, deren gewählter Zweig nichts deklariert — Wahl getroffen, Wirkung offen. */
  const unredactedOf = (declared: LevelUpChoices['declaredSources']) =>
    unredactedChoiceFeatures(declared, answerOf).map((f) => ({ ...f, desc: f.desc ?? '', gainedAt: st.delta!.toLevel }));
  const unredactedBase = $derived(st.delta ? unredactedOf(src.choices.baseDeclared) : []);
  const unredactedFeats = $derived(st.delta ? unredactedOf(src.choices.featDeclared) : []);

  // Merkmale ohne deklarierte Wirkung bekommen trotzdem eine Zeile: ihre Prosa bleibt sonst weg.
  const notes = $derived<FeatureNote[]>(st.delta
    ? fallbackSheetNotes([
        ...gainedFeatures, ...unredactedBase.filter(forClassFeaturesField),
        ...withoutDeclaredChoiceFeatures(
          withoutSpellAccessFeatures(st.chosenFeats.map((f) => featToGainedFeature(f, st.delta!.toLevel)), featAccess)),
        ...unredactedFeats,
      ])
    : []);
  /** Getrennt von `notes`: sie gehen in die Volksmerkmale, nicht ins Klassenmerkmale-Feld. */
  const speciesNotes = $derived<FeatureNote[]>(fallbackSheetNotes([
    ...speciesNoteFeatures(speciesTraits), ...unredactedBase.filter((f) => !forClassFeaturesField(f)),
  ]));

  // Eine undeklarierte Wahl fängt niemand mehr auf — die Meldung überlebt den Lauf im Bogentext.
  const gaps = $derived([...new Set([
    ...declarationGapLines(src.choices.baseDeclared, unredactedBase),
    ...declarationGapLines(src.choices.featDeclared, unredactedFeats),
  ])]);

  const featuresText = $derived(
    [
      src.character.classFeatures,
      ...sheetNoteLines(notes),
      ...optionListNoteLines(src.choices.classOptionFeatures, answerOf),
      ...spellAccessNoteLines(src.choices.baseAccess, st.answers),
      ...spellAccessNoteLines(featAccess, st.answers),
      ...gaps,
    ].filter((s) => s?.trim()).join('\n'),
  );

  const summaryLine = $derived.by(() => {
    if (!st.delta) return '';
    const names = [
      ...gainedFeatures.map((f) => f.nameDe || f.name),
      ...speciesTraits.map((t) => t.nameDe || t.name),
      ...st.chosenFeats.map((f) => f.nameDe),
    ];
    const sub = st.chosenSubclass ? ` · Subklasse: ${st.chosenSubclass.name}` : '';
    return `${st.delta.klasseName} Stufe ${st.delta.fromLevel} → ${st.delta.toLevel}${sub}${names.length ? ` · ${names.join(', ')}` : ''}`;
  });

  return {
    get subFeatures() { return subFeatures; },
    get gainedFeatures() { return gainedFeatures; },
    get speciesTraits() { return speciesTraits; },
    get baseAccess() { return baseAccess; },
    get featAccess() { return featAccess; },
    get declaredSpells() { return declaredSpells; },
    get charLevelSpells() { return charLevelSpells; },
    get baseRiders() { return baseRiders; },
    get featRiders() { return featRiders; },
    get decisions() { return decisions; },
    get ownedFeats() { return ownedFeats; },
    get featSlots() { return unlocked.featSlots; },
    get styleOffer() { return unlocked.styleOffer; },
    get featsToPick() { return featsToPick; },
    get hp() { return hp; },
    get flagged() { return flagged; },
    get speciesNotes() { return speciesNotes; },
    get featuresText() { return featuresText; },
    get summaryLine() { return summaryLine; },
  };
}

export type LevelUpEffects = ReturnType<typeof createLevelUpEffects>;
