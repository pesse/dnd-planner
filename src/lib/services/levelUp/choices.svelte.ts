/**
 * Die Wahl-Ketten beider Checkpoints: aus den Deklarationen der neu gewonnenen Merkmale
 * entstehen die Fragen. Reine Ableitung, kein DOM und kein Laden.
 */
import { buildFeatureChoices } from './questions';
import type { ChosenFeat } from './features';
import { answerValues, hasAnswer } from './answers';
import { featureNote, type FeatureNote } from '../featureText';
import { declaredFeatures, forClassFeaturesField, type DeclaredFeature } from '../../domain/declaredFeature';
import { expertiseChoices } from '../../domain/declaration/expertise';
import { skillProficiencyChoices } from '../../domain/declaration/skillProficiency';
import { savingThrowProficiencyChoices, sheetSaveProficiencies } from '../../domain/declaration/savingThrowProficiency';
import { languageChoices } from '../../domain/declaration/languages';
import { toolProficiencyChoices, type ToolItem } from '../../domain/declaration/toolProficiency';
import { abilityIncreaseChoices } from '../../domain/declaration/abilityIncrease';
import { isOptionListFeature, optionListChoices } from '../../domain/declaration/optionList';
import { characterPropertyChoices } from '../../domain/core/characterProperties';
import { sheetSkillProficiencies } from '../../domain/declaration/skillProficiency';
import { spellAccessChoices, spellListChoiceId, type SpellAccessGrant } from '../../domain/spellcasting/access';
import type { AnalysisChoice, GainedFeature } from '../../domain/core/analysisTypes';
import type { LevelUpDelta } from '../levelUp';
import type { Character } from '../../schemas/characterSchema';
import type { Trait } from '../../schemas/species';
import type { LevelUpQuestion } from '../../schemas/levelUp';

export interface ChoiceSources {
  delta: LevelUpDelta | null;
  /** Nachgeladene Subklassen-Merkmale einer JETZT getroffenen Subklassen-Wahl. */
  subFeatures: GainedFeature[];
  chosenFeats: ChosenFeat[];
  /** Speziesmerkmale, die erst dieser Aufstieg freischaltet. */
  speciesTraits: Trait[];
  /**
   * Geladen statt abgeleitet, beide Seiten gleich: der Zugang eines Klassenmerkmals hängt an
   * der ganzen Progression (auch längst erworbene Kontingente wachsen), der eines Talents am
   * Bestand des Charakters.
   */
  baseAccess: SpellAccessGrant[];
  featAccess: SpellAccessGrant[];
  answers: Record<string, string | string[]>;
  skills: Character['skills'];
  saveProfs: Character['saveProfs'];
  /** Optionen der Werkzeug-Wahl, aus `items/tools/`. */
  tools: ToolItem[];
}

export function createLevelUpChoices(src: ChoiceSources) {
  /**
   * Alle Merkmale dieses Aufstiegs mit Herkunft — die eine Quelle jeder Deklaration.
   * `subFeatures` gehört dazu, weil bei einer JETZT getroffenen Subklassen-Wahl nur dort
   * Merkmale stehen (`delta.subclassFeaturesGained` ist dann leer); überschneiden können sich
   * die beiden nicht. Speziesmerkmale nur, soweit sie erst jetzt einsetzen — die übrigen
   * hat der Wizard abgearbeitet.
   */
  const declaredSources = $derived<DeclaredFeature[]>(
    src.delta
      ? [
          ...declaredFeatures('class', src.delta.featuresGained),
          ...(src.delta.multiclassFeature ? [src.delta.multiclassFeature] : []),
          ...declaredFeatures('subclass', [...src.delta.subclassFeaturesGained, ...src.subFeatures]),
          ...declaredFeatures('species', src.speciesTraits),
          ...declaredFeatures('feat', src.chosenFeats),
        ]
      : [],
  );
  // Der einzige Grund, weshalb die Herkunft hier zählt: die Wahl eines Talents gehört zum
  // Talent-Checkpoint, nicht zum Merkmals-Checkpoint.
  const baseDeclared = $derived(declaredSources.filter((f) => f.source !== 'feat'));
  const featDeclared = $derived(declaredSources.filter((f) => f.source === 'feat'));

  const declaredOptionFeatures = $derived(baseDeclared.filter(isOptionListFeature));
  /** Die Bogenzeilen der Zweigwahlen fürs Klassenmerkmale-Feld — ohne Speziesmerkmale. */
  const classOptionFeatures = $derived(declaredOptionFeatures.filter(forClassFeaturesField));
  const baseOptionAnalysis = $derived(optionListChoices(declaredOptionFeatures));
  // Ein Zugang hinter einer Zweigwahl (Druidischer Krieger) gilt erst mit genau dieser Antwort.
  const baseAccess = $derived(
    src.baseAccess.filter((g) => {
      if (!g.branch) return true;
      const branchChoice = baseOptionAnalysis.find((c) => c.featureKey === g.featureKey);
      return !!branchChoice && src.answers[branchChoice.id] === g.branch;
    }),
  );

  // Die Expertise-Optionen kommen aus dem BOGEN (deutsche Schlüssel → englische SRD-Namen),
  // nicht aus dem Vault: sie sind der Übungsstand dieses Charakters.
  const sheetSkills = $derived(sheetSkillProficiencies(src.skills));
  const baseExpertiseAnalysis = $derived(expertiseChoices(baseDeclared, sheetSkills.prof, sheetSkills.exp));
  // Gegenschnitt derselben Liste: gewählt wird, was noch nicht geübt ist.
  const baseSkillProfAnalysis = $derived(skillProficiencyChoices(baseDeclared, sheetSkills.prof));
  // Der Bogen VOR dem Aufstieg: danach trüge er die Übung des festen Grants am selben Merkmal.
  const sheetSaves = $derived(sheetSaveProficiencies(src.saveProfs));
  const baseSaveProfAnalysis = $derived(savingThrowProficiencyChoices(baseDeclared, sheetSaves));
  const baseLanguageAnalysis = $derived(languageChoices(baseDeclared));
  const baseToolAnalysis = $derived(toolProficiencyChoices(baseDeclared, src.tools));
  const baseAbilityAnalysis = $derived(abilityIncreaseChoices(baseDeclared));
  // Reaktiv: die Zauber-Wahl entsteht erst mit der beantworteten Liste — ohne deren
  // Klassenfilter böte der Picker die ganze Bibliothek an.
  const accessAnalysis = (grants: SpellAccessGrant[]) =>
    grants.flatMap((g) => spellAccessChoices(g, (src.answers[spellListChoiceId(g)] as string) ?? ''));
  const baseAccessAnalysis = $derived.by(() => accessAnalysis(baseAccess));
  const featAccessAnalysis = $derived.by(() => accessAnalysis(src.featAccess));
  // Heute ohne Vault-Fall, trotzdem aus derselben Liste: ein Talent oder spätes Speziesmerkmal,
  // das eine Grundeigenschaft zur Wahl stellt, verlöre sie sonst still.
  const basePropertyAnalysis = $derived(characterPropertyChoices(baseDeclared));

  const baseOptionChoices = $derived(buildFeatureChoices(baseOptionAnalysis));
  const baseExpertiseChoices = $derived(buildFeatureChoices(baseExpertiseAnalysis));
  const baseSkillProfChoices = $derived(buildFeatureChoices(baseSkillProfAnalysis));
  const baseSaveProfChoices = $derived(buildFeatureChoices(baseSaveProfAnalysis));
  const baseLanguageChoices = $derived(buildFeatureChoices(baseLanguageAnalysis));
  const baseToolChoices = $derived(buildFeatureChoices(baseToolAnalysis));
  const baseAbilityChoices = $derived(buildFeatureChoices(baseAbilityAnalysis));
  const basePropertyChoices = $derived(buildFeatureChoices(basePropertyAnalysis));
  const baseAccessChoices = $derived(buildFeatureChoices(baseAccessAnalysis));
  const featAccessChoices = $derived(buildFeatureChoices(featAccessAnalysis));

  const featDeclaredAnalysis = $derived([
    ...optionListChoices(featDeclared.filter(isOptionListFeature)),
    ...expertiseChoices(featDeclared, sheetSkills.prof, sheetSkills.exp),
    ...skillProficiencyChoices(featDeclared, sheetSkills.prof),
    ...savingThrowProficiencyChoices(featDeclared, sheetSaves),
    ...languageChoices(featDeclared),
    ...toolProficiencyChoices(featDeclared, src.tools),
    ...characterPropertyChoices(featDeclared),
    ...abilityIncreaseChoices(featDeclared),
  ]);
  const featDeclaredChoices = $derived(buildFeatureChoices(featDeclaredAnalysis));

  const baseChoiceQs = $derived([
    ...baseOptionChoices,
    ...baseExpertiseChoices,
    ...baseSkillProfChoices,
    ...baseSaveProfChoices,
    ...baseLanguageChoices,
    ...baseToolChoices,
    ...basePropertyChoices,
    ...baseAbilityChoices,
    ...baseAccessChoices,
  ]);
  const featChoiceQs = $derived([...featAccessChoices, ...featDeclaredChoices]);

  /** Nur die Wahl-Form trägt die Options-Tooltips (`optionHelpDe`), der Fragebogen nicht. */
  const analysisById = $derived.by(() => {
    const map = new Map<string, AnalysisChoice>();
    for (const c of [
      ...baseOptionAnalysis,
      ...baseExpertiseAnalysis,
      ...baseSkillProfAnalysis,
      ...baseSaveProfAnalysis,
      ...baseLanguageAnalysis,
      ...baseToolAnalysis,
      ...basePropertyAnalysis,
      ...baseAbilityAnalysis,
      ...baseAccessAnalysis,
      ...featAccessAnalysis,
      ...featDeclaredAnalysis,
    ]) map.set(c.id, c);
    return map;
  });

  const featureByKey = $derived(
    new Map(declaredSources.filter((f) => f.key).map((f) => [f.key!, f])),
  );

  const isAnswered = (questions: LevelUpQuestion[]): boolean =>
    questions.every((q) => !q.required || hasAnswer(src.answers[q.id]));

  return {
    get declaredSources() { return declaredSources; },
    get baseDeclared() { return baseDeclared; },
    get featDeclared() { return featDeclared; },
    get declaredOptionFeatures() { return declaredOptionFeatures; },
    get classOptionFeatures() { return classOptionFeatures; },
    get baseAccess() { return baseAccess; },
    get baseOptionChoices() { return baseOptionChoices; },
    get baseExpertiseChoices() { return baseExpertiseChoices; },
    get baseSkillProfChoices() { return baseSkillProfChoices; },
    get baseSaveProfChoices() { return baseSaveProfChoices; },
    get baseLanguageChoices() { return baseLanguageChoices; },
    get baseToolChoices() { return baseToolChoices; },
    get baseAbilityChoices() { return baseAbilityChoices; },
    get baseAccessChoices() { return baseAccessChoices; },
    get featAccessChoices() { return featAccessChoices; },
    get baseChoiceQs() { return baseChoiceQs; },
    get featChoiceQs() { return featChoiceQs; },
    get analysisById() { return analysisById; },
    /**
     * Das Merkmal hinter einer Frage, als Text neben der Frage. Die Optionslabels kommen vom
     * Fragesteller, weil nur er weiß, welche Absätze des `desc` schon im Tooltip stehen.
     */
    featureNoteOf(featureKey: string, optionLabels: readonly string[] = []): FeatureNote | null {
      return featureNote(featureByKey.get(featureKey), optionLabels);
    },
    get allBaseAnswered() { return isAnswered(baseChoiceQs); },
    get allFeatAnswered() { return isAnswered(featChoiceQs); },
    isAnswered,
    /** Die KANONISCHE (englische) Antwort einer deklarierten Zweigwahl — der Options-Schlüssel. */
    optionAnswer(id: string): string {
      const q = [
        ...baseOptionChoices, ...baseExpertiseChoices, ...baseSkillProfChoices, ...baseSaveProfChoices, ...baseLanguageChoices,
        ...baseToolChoices, ...basePropertyChoices, ...baseAbilityChoices, ...featDeclaredChoices,
      ].find((x) => x.id === id);
      return q ? answerValues(q, src.answers[id]) : '';
    },
  };
}

export type LevelUpChoices = ReturnType<typeof createLevelUpChoices>;
