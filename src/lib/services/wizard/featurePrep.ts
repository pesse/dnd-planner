/**
 * Aufbereitung der Stufe-1-Merkmale für den Erstell-Wizard. Bewusst RUNENFREI und außerhalb
 * von `characterWizard.svelte.ts`: die Eval-Strecke läuft ohne Svelte-Compiler und müsste den
 * Aufbau sonst abschreiben — und würde vom echten Wizard-Eingang wegdriften.
 */
import { featuresUpTo } from '../../domain/core/classProgression';
import { getProgressionByKey } from '../../libraries/classLibrary';
import { traitsUpTo } from '../../domain/core/traitLevel';
import type { ClassProgression } from '$lib/schemas/classProgression';
import { getSpeciesByKey } from '$lib/libraries/speciesLibrary';
import type { Trait } from '$lib/schemas/species';
import { getBackgroundByKey } from '$lib/libraries/backgroundsLibrary';
import { featSpecialisation } from '$lib/domain/feats';
import type { Background } from '$lib/schemas/background';
import { getFeats } from '$lib/libraries/featsLibrary';
import { featDesc, featDisplayName, type FeatEntry } from '$lib/domain/feats';
import { isFlowOwnedChoiceFeature } from '../levelUp';
import { spellAccessGrantOf, type SpellAccessGrant } from '../../domain/spellcasting/access';
import { isSpellAccessFeature } from '../../domain/declaration/casting';
import { grantedInstanceId } from '../../domain/declaration/featInstances';
import { sizeChoiceOf } from '../speciesSize';
import type { AnalysisChoice } from '../../domain/core/analysisTypes';
import type { FeatureClassContext, GainedFeature } from '../../domain/core/analysisTypes';
import type { SummaryFeature } from '../aiActions/fieldSummaryAction';
import { declarationOf, declaredFeatures, ownsSheetLine, type DeclaredFeature } from '../../domain/declaredFeature';
import { ABILITY_LABEL_BY_NAME } from '$lib/schemas/abilities';
import { classCastingAbility } from '../../domain/spellcasting/classOffer';

export interface FeatureBasics {
  species: { sourceKey: string; name: string };
  klass: { sourceKey: string; name: string; subclassKey?: string; subclassName?: string };
  background: { sourceKey: string; name: string };
  /** Talente, die ein Speziesmerkmal wählen ließ (`traitFeat.ts`), samt diesem Merkmal. */
  traitFeats?: { key: string; grantedBy: string }[];
}

export interface FeaturePrep {
  gained: GainedFeature[];
  spellAccess: SpellAccessGrant[];
  sizeChoice: AnalysisChoice | null;
  /** Erzwungene Speziesmerkmals-Wahlen stecken hier, nicht in `gained` — sonst im Klassentext. */
  speciesFeatures: GainedFeature[];
  /**
   * Die eine Quelle jeder Deklarationsauswertung, bewusst UNGEFILTERT: ein Merkmal, das wegen
   * seiner Wahl aus der Merkmalsstrecke fällt, gewährt sein `grants` trotzdem. Gefiltert wird an
   * der Aufrufstelle nach Deklarationsart, nie nach Herkunft.
   */
  declared: DeclaredFeature[];
  summaryClass: SummaryFeature[];
  summarySpecies: SummaryFeature[];
  classContext: FeatureClassContext;
  /** Je Talent-Instanz der Schritt, in dem es gewählt wurde — dort stehen auch seine Wahlen. */
  featOwners: FeatOwner[];
}

/** `owner`: `'background'` oder der Key des Speziesmerkmals, das das Talent wählen ließ. */
export interface FeatOwner {
  featureKey: string;
  sourceId: string;
  owner: string;
}

/**
 * `aiInterpretsRest` ist die Rückfahrkarte: das Merkmal ist aus der Analyse gefiltert, seine
 * undeklarierte Prosa braucht trotzdem eine Bogen-Zeile — im Aufstieg leistet das
 * `unredactedChoiceFeatures`, hier die Ausnahme im Filter.
 */
function level1Features(p: ClassProgression | null, source: 'class' | 'subclass'): GainedFeature[] {
  if (!p) return [];
  return featuresUpTo(p, 1)
    .filter((f) => !isFlowOwnedChoiceFeature(f) || ownsSheetLine(f))
    .map((f) => ({
      name: f.name || f.nameDe || '',
      nameDe: f.nameDe || f.name,
      desc: f.desc || f.descDe || '',
      descDe: f.descDe,
      source,
      gainedAt: 1,
      key: f.key,
      ...declarationOf(f),
    }));
}

/**
 * Talente kommen aus Hintergrund und Speziesmerkmal und nur über `gained` in die Listen —
 * ohne ihre Deklaration hier wäre sie unsichtbar.
 */
function featGained(feats: FeatEntry[], key: string, choice = ''): GainedFeature | null {
  const feat = feats.find((f) => f.sourceKey === key);
  if (!feat) return null;
  return {
    name: feat.name || featDisplayName(feat),
    nameDe: featDisplayName(feat),
    desc: feat.desc || featDesc(feat),
    descDe: feat.descDe,
    source: 'feat',
    gainedAt: 1,
    key,
    choice: choice || undefined,
    ...declarationOf(feat),
  };
}

const originFeat = (bg: Background | null, feats: FeatEntry[]): GainedFeature | null =>
  bg?.featKey ? featGained(feats, bg.featKey, featSpecialisation(bg)) : null;

/**
 * Aus der ROHEN Progression, weil `gained` um die flow-eigenen Wahlen beschnitten ist;
 * das Herkunftstalent steckt umgekehrt nur in `gained`.
 */
function declaredSources(
  prog: ClassProgression | null,
  sub: ClassProgression | null,
  traits: Trait[],
  gained: GainedFeature[],
  bg: Background | null,
): DeclaredFeature[] {
  return [
    ...declaredFeatures('class', prog ? featuresUpTo(prog, 1) : []),
    ...declaredFeatures('subclass', sub ? featuresUpTo(sub, 1) : []),
    ...declaredFeatures('species', traits),
    ...declaredFeatures('feat', gained.filter((f) => f.source === 'feat')),
    ...declaredFeatures('background', bg?.grantsChoice?.length ? [backgroundChoiceFeature(bg)] : []),
  ];
}

/** Als Text der Vorteil, um den es geht, nicht die Hintergrundgeschichte. */
function backgroundChoiceFeature(bg: Background): Omit<DeclaredFeature, 'source'> {
  const tool = bg.benefits.find((b) => b.type === 'tool_proficiency');
  return {
    key: bg.key,
    name: bg.name,
    nameDe: bg.nameDe,
    desc: tool?.desc,
    descDe: tool?.descDe,
    grantsChoice: bg.grantsChoice,
  };
}

/** Identität und Vorgabe einer Talent-Instanz — dieselbe Regel wie `featInstances`. */
interface FeatPlace {
  sourceId: string;
  specialisation: string;
}

/**
 * Aus DERSELBEN Liste wie jede andere Deklaration — der Hochelf gewährt einen Zaubertrick
 * wie ein Talent. `places` steht index-gleich zu den Talenten in `declared`: dasselbe Talent
 * kann zweimal darin stehen (Hintergrund und Vielseitig).
 */
function spellAccessGrants(declared: DeclaredFeature[], places: FeatPlace[]): SpellAccessGrant[] {
  let featIndex = 0;
  return declared
    .map((f) => {
      const place = f.source === 'feat' ? places[featIndex++] : undefined;
      return isSpellAccessFeature(f) ? spellAccessGrantOf(f, place ?? {}) : null;
    })
    .filter((g): g is SpellAccessGrant => g !== null);
}

function traitFeatures(traits: Trait[]): GainedFeature[] {
  return traits.map((t) => ({
    name: t.name || t.nameDe || '',
    nameDe: t.nameDe || t.name,
    desc: t.desc || t.descDe || '',
    descDe: t.descDe,
    source: 'species' as const,
    gainedAt: 1,
    key: t.key,
    ...declarationOf(t),
  }));
}

function classContextOf(klass: FeatureBasics['klass'], prog: ClassProgression | null): FeatureClassContext {
  const casterType = prog?.casterType ?? 'NONE';
  const ability = classCastingAbility(prog);
  return {
    klasseName: klass.name,
    subclassName: klass.subclassName ?? '',
    casterType,
    casterKind: casterType === 'NONE' ? 'none' : 'prepared',
    spellcastingAbility: ability ? ABILITY_LABEL_BY_NAME[ability] : '',
    toLevel: 1,
  };
}

export async function buildFeaturePrep(basics: FeatureBasics): Promise<FeaturePrep> {
  const { species, klass, background } = basics;
  const [prog, sub, spec, bg, feats] = await Promise.all([
    getProgressionByKey(klass.sourceKey),
    klass.subclassKey ? getProgressionByKey(klass.subclassKey) : Promise.resolve(null),
    getSpeciesByKey(species.sourceKey),
    getBackgroundByKey(background.sourceKey),
    getFeats(),
  ]);

  // Englisch geführt: `name`/`desc` sind kanonisch (so liest sie jeder Deutungs-Call),
  // `nameDe`/`descDe` reisen als Quelle der Übersetzungs-Calls mit.
  const gained: GainedFeature[] = [...level1Features(prog, 'class'), ...level1Features(sub, 'subclass')];
  const places: FeatPlace[] = [];
  const featOwners: FeatOwner[] = [];
  const fromTrait = new Set<GainedFeature>();
  const feat = originFeat(bg, feats);
  if (feat) {
    gained.push(feat);
    places.push({ sourceId: feat.key ?? '', specialisation: featSpecialisation(bg) });
    featOwners.push({ featureKey: feat.key ?? '', sourceId: feat.key ?? '', owner: 'background' });
  }
  for (const pick of basics.traitFeats ?? []) {
    const picked = featGained(feats, pick.key);
    if (!picked) continue;
    gained.push(picked);
    fromTrait.add(picked);
    const twin = pick.key === bg?.featKey;
    const sourceId = twin ? grantedInstanceId(pick.key, pick.grantedBy) : pick.key;
    places.push({ sourceId, specialisation: '' });
    featOwners.push({ featureKey: pick.key, sourceId, owner: pick.grantedBy });
  }

  const traits = traitsUpTo(spec?.traits ?? [], 1);
  const declared = declaredSources(prog, sub, traits, gained, bg);
  const spellAccess = spellAccessGrants(declared, places);
  const speciesFeatures = traitFeatures(traits);

  const toSummary = (g: GainedFeature): SummaryFeature => ({
    name: g.name,
    nameDe: g.nameDe,
    desc: g.desc,
    source: g.source === 'subclass' ? 'class' : g.source,
    group: g.source !== 'feat' ? klass.name : fromTrait.has(g) ? species.name : background.name,
    gainedAt: g.gainedAt,
    choice: g.choice,
  });

  return {
    gained,
    spellAccess,
    sizeChoice: sizeChoiceOf(spec),
    speciesFeatures,
    declared,
    summaryClass: gained.map(toSummary),
    summarySpecies: speciesFeatures.map((f) => ({
      name: f.name,
      nameDe: f.nameDe,
      desc: f.desc,
      source: 'species',
      group: species.name,
    })),
    classContext: classContextOf(klass, prog),
    featOwners,
  };
}
