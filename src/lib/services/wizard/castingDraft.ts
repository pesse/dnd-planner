/**
 * Der Charakter, wie er gerade IM WIZARD aussieht — Links, Merkmals-Ledger, Attribute. Mehr
 * liest die Zauber-Auflösung nicht, und ohne sie kennt sie weder die Zweigwahl noch das
 * Talent des Hintergrunds. Gegenstück zu `castingInput` des Editors
 * (`services/characterFormCasting.svelte.ts`); die Montage baut denselben Charakter zu Ende.
 */
import { formatClassLevel, formatSpecies } from '$lib/schemas/classLevelText';
import { characterSchema, type Character, type CharacterFeatureEntry, type OptionPick } from '$lib/schemas/characterSchema';
import type { CharacterSpellcasting } from '$lib/schemas/spellcasting';
import { mod } from '$lib/schemas/abilities';
import { choiceLabelsDe, type AnalysisChoice } from '../../domain/core/analysisTypes';
import type { DeclaredAnswer } from '../../domain/core/declaredChoice';
import { cloneSpellcasting } from '../../domain/spellcasting/write';
import type { GrantInput } from '../../domain/core/proficiencyGrants';
import { applyAsi, type AsiAllocation } from './backgroundAsi';
import { ABILITY_KEYS, type AbilityScores } from './pointBuy';

/** Strukturell statt nominal: `CharacterWizard` erfüllt das, ein Testobjekt ebenso. */
export interface WizardCastingSource {
  klass: { sourceKey: string; name: string; subclassKey?: string; subclassName?: string };
  species: { sourceKey: string; name: string; subspeciesKey?: string; subspeciesName?: string };
  background: { sourceKey: string; name: string };
  declaredChoices: AnalysisChoice[];
  declaredAnswers: DeclaredAnswer[];
  fightingStyles: string[];
  traitFeats: Record<string, string[]>;
  optionPicks: OptionPick[];
  scores: AbilityScores;
  asi: AsiAllocation;
  spellcasting: CharacterSpellcasting;
}

export function applyLinks(c: Character, w: WizardCastingSource): void {
  c.classes = [{
    sourceKey: w.klass.sourceKey,
    name: w.klass.name,
    ...(w.klass.subclassKey ? { subclassKey: w.klass.subclassKey, subclassName: w.klass.subclassName } : {}),
    level: 1,
  }];
  c.species = {
    sourceKey: w.species.sourceKey,
    name: w.species.name,
    ...(w.species.subspeciesKey ? { subspeciesKey: w.species.subspeciesKey, subspeciesName: w.species.subspeciesName } : {}),
  };
  c.backgroundRef = { sourceKey: w.background.sourceKey, name: w.background.name };
  c.classLevel = formatClassLevel(c.classes);
  c.race = formatSpecies(c.species);
  c.background = w.background.name;
}

/**
 * Zauber-Wahlen tragen `isBuildDecision: false` und fallen hier durch — sie stehen im
 * Zauber-Block, nicht im Merkmals-Ledger.
 */
export function featureLedger(w: WizardCastingSource): CharacterFeatureEntry[] {
  const byId = new Map(w.declaredChoices.map((ch) => [ch.id, ch]));
  return w.declaredAnswers.flatMap((rc) => {
    const ch = byId.get(rc.id);
    if (!ch?.isBuildDecision || !ch.featureKey) return [];
    // `choice` englisch (Prompt-Kanal späterer Stufen), `choiceDe` als Anzeige.
    return [{
      sourceKey: ch.featureKey,
      name: '',
      choice: rc.choice,
      choiceDe: choiceLabelsDe(ch, rc.choice),
      choiceId: ch.id,
      gainedAt: 1,
      desc: '',
    }];
  });
}

export function applyFeatureLedger(c: Character, w: WizardCastingSource): void {
  c.features.push(...featureLedger(w));
}

/** Kampfstile und Talente aus Speziesmerkmalen; ohne Anzeigenamen — den holt die Montage. */
export const featLinks = (w: WizardCastingSource): CharacterFeatureEntry[] => {
  const link = (key: string, grantedBy?: string): CharacterFeatureEntry =>
    ({ sourceKey: key, name: '', choice: '', choiceDe: '', choiceId: '', gainedAt: 1, desc: '', ...(grantedBy ? { grantedBy } : {}) });
  return [
    ...w.fightingStyles.map((key) => link(key)),
    ...traitFeatPicks(w.traitFeats).map((p) => link(p.key, p.grantedBy)),
  ];
};

/** Die Talente aus Speziesmerkmalen samt dem Merkmal, das sie vergab. */
export const traitFeatPicks = (traitFeats: Record<string, string[]>): { key: string; grantedBy: string }[] =>
  Object.entries(traitFeats).flatMap(([grantedBy, keys]) => keys.map((key) => ({ key, grantedBy })));

/** Übungsschritt und Montage fragen dieselben Quellen — Talent-Links eingeschlossen (Begabt). */
export const wizardGrantInput = (w: WizardCastingSource): GrantInput => ({
  classes: [{ sourceKey: w.klass.sourceKey, name: w.klass.name, subclassKey: w.klass.subclassKey }],
  species: { sourceKey: w.species.sourceKey, subspeciesKey: w.species.subspeciesKey },
  backgroundRef: { sourceKey: w.background.sourceKey },
  features: featLinks(w),
});

/** Point-Buy + Hintergrund-ASI; die Erhöhungen der Merkmals-Rider legt die Montage darauf. */
export const draftScores = (w: WizardCastingSource): AbilityScores => applyAsi(w.scores, w.asi);

export function applyScores(c: Character, scores: AbilityScores): void {
  c.abilities = { ...scores };
  c.mods = Object.fromEntries(ABILITY_KEYS.map((k) => [k, mod(scores[k])])) as AbilityScores;
}

/**
 * Synchron, weil der `$effect` des Zauber-Schritts sonst seine Abhängigkeiten verliert — was
 * die Auflösung an Bibliotheken braucht, lädt sie selbst. Das Talent des Hintergrunds steht
 * bewusst nicht im Ledger: `featInstances` zieht es aus `backgroundRef`.
 */
export function wizardCastingInput(w: WizardCastingSource): Character {
  const c = characterSchema.parse({ name: 'Entwurf' });
  applyLinks(c, w);
  applyFeatureLedger(c, w);
  c.features.push(...featLinks(w));
  c.optionPicks = w.optionPicks.map((p) => ({ ...p }));
  applyScores(c, draftScores(w));
  c.spellcasting = cloneSpellcasting(w.spellcasting);
  return c;
}
