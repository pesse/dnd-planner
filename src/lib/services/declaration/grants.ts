/**
 * Das unbedingte `grants` am Merkmal selbst — die einzige der drei Deklarationen, die das
 * Merkmal NICHT aus dem Notiz-Eingang nimmt: es trägt weiter Prosa, die eine Bogenzeile
 * verdient.
 */
import type { Change, FeatureRider } from '../../schemas/levelUp';
import { isEmptyProficiencyGrant, type FeatureGrant } from '../../schemas/grants';
import { proficiencyGrantChanges } from '../../domain/core/proficiencyGrants';
import { characterPropertyChanges, isEmptyCharacterProperties } from '../../domain/core/characterProperties';
import { abilityRiderFields } from './abilityIncrease';
import type { FeatureSource } from '../../domain/declaredFeature';
import { featureIdOf } from '$lib/utils/text';
import { emptyRider } from './rider';

/**
 * Was eine Deklaration gewährt, das der Rider nicht ausdrücken kann — heute die
 * EINGESCHRÄNKTE Waffen-Übung und die Grundeigenschaften. Alles Übrige reist über
 * `withGrant`; daher die Ausschlussliste, sonst wirkte das Feld deklarierbar, aber folgenlos.
 */
export function declaredGrantChanges(
  features: readonly DeclaredGrantSource[],
  meta: { step: string; source: string },
): Change[] {
  const out: Change[] = [];
  // Dasselbe Merkmal erreicht den Aufstieg aus mehreren Richtungen — ohne Guard doppelt.
  const seen = new Set<string>();
  for (const f of features) {
    if (!f.grants || isEmptyFeatureGrant(f.grants)) continue;
    const id = featureIdOf(f);
    if (seen.has(id)) continue;
    seen.add(id);
    const source = { ...meta, source: f.key || meta.source };
    out.push(
      ...proficiencyGrantChanges(f.grants.proficiencies, source, ['skills', 'savingThrows', 'weapons', 'armor', 'tools']),
      // Nicht in der Ausschlussliste: Eigenschaften reisen nie über den Rider.
      ...characterPropertyChanges(f.grants.properties, source),
    );
    if (f.grants.halfProficiencySkills)
      out.push({ target: 'halfProficiencySkills', ...source, label: 'Alleskönner: halber Übungsbonus auf ungeübte Fertigkeiten' });
  }
  return out;
}

/**
 * Über `keyof FeatureGrant` total, weil das Ergebnis in `declaredGrantChanges` filtert: ein
 * neues Feld, das hier fehlte, ließe ein Merkmal, dessen einzige Mechanik es ist, komplett
 * ausfallen — noch bevor die geprüften Senken es zu sehen bekämen.
 */
export function filledGrantFields(g: FeatureGrant): (keyof FeatureGrant)[] {
  const filled: { [K in keyof FeatureGrant]-?: () => boolean } = {
    proficiencies: () => !isEmptyProficiencyGrant(g.proficiencies),
    languages: () => g.languages.length > 0,
    extraCantrips: () => g.extraCantrips > 0,
    extraPreparedCount: () => g.extraPreparedCount > 0,
    abilities: () => g.abilities.length > 0,
    perLevel: () => g.perLevel.hpMax !== 0,
    hpMaxBonus: () => g.hpMaxBonus !== 0,
    properties: () => !isEmptyCharacterProperties(g.properties),
    halfProficiencySkills: () => g.halfProficiencySkills,
    armorClass: () => g.armorClass.length > 0,
    attack: () => g.attack.length > 0,
    savingThrow: () => g.savingThrow.length > 0,
    aura: () => g.aura.length > 0,
    defenses: () => g.defenses.length > 0,
    speeds: () => g.speeds.length > 0,
    senses: () => g.senses.length > 0,
    initiative: () => g.initiative.length > 0,
    criticalHit: () => g.criticalHit !== undefined,
    attunementLimit: () => g.attunementLimit !== undefined,
    checks: () => g.checks.length > 0,
  };
  return (Object.keys(filled) as (keyof FeatureGrant)[]).filter((k) => filled[k]());
}

export const isEmptyFeatureGrant = (g: FeatureGrant): boolean => filledGrantFields(g).length === 0;

/** Klassenmerkmal, Trait und Talent erfüllen das strukturell. */
export interface DeclaredGrantSource {
  key?: string;
  name: string;
  nameDe?: string;
  source?: FeatureSource;
  grants?: FeatureGrant;
}

/**
 * Die Aufzählung in `withGrant` ist von Hand und ignorierte ein neues Feld STILL. Diese
 * Tabelle ist über `keyof` total und bricht dann den Build.
 */
const GRANT_SINKS: { [K in keyof FeatureGrant]-?: 'rider' | 'change' | 'perLevel' | 'runtime' } = {
  proficiencies: 'rider', // `weaponsOther` daraus zusätzlich als Change
  languages: 'rider',
  abilities: 'rider',
  extraCantrips: 'rider',
  extraPreparedCount: 'rider',
  perLevel: 'perLevel',
  hpMaxBonus: 'perLevel',
  properties: 'change',
  halfProficiencySkills: 'change',
  armorClass: 'runtime',
  attack: 'runtime',
  savingThrow: 'runtime',
  aura: 'runtime',
  defenses: 'runtime',
  speeds: 'runtime',
  senses: 'runtime',
  initiative: 'runtime',
  criticalHit: 'runtime',
  attunementLimit: 'runtime',
  checks: 'runtime',
};

/** Ein Grant, der nur zur Laufzeit wirkt, schreibt nichts in den Charakter und braucht keinen Rider. */
export const grantWritesCharacter = (g: FeatureGrant): boolean =>
  filledGrantFields(g).some((k) => GRANT_SINKS[k] !== 'runtime');

/**
 * GENAU die Felder, die `featureGrantSchema` ausdrücken kann; alles Übrige des Riders bleibt
 * stehen, weil die Deklaration darüber nichts sagt. `perLevel`, `hpMaxBonus`, `armorClass`, `attack`,
 * `savingThrow`, `aura`, `defenses`, `speeds`, `senses`, `initiative`, `criticalHit`, `checks` und `attunementLimit`
 * fehlen absichtlich — sie wirken zur Laufzeit (`hpPerLevelSources`, `armorClassDerivation`,
 * `attackEffectRows`, `savingThrowDerivations`, `characterAuras`, `characterDefenses`,
 * `characterMovement`, `combatFallbacks`, `criticalRange`, `skillCheckEffects`, `attunementLimit`).
 */
export function withGrant(rider: FeatureRider, grants: FeatureGrant): FeatureRider {
  const p = grants.proficiencies;
  return {
    ...rider,
    extraCantrips: grants.extraCantrips,
    extraPreparedCount: grants.extraPreparedCount,
    ...abilityRiderFields(grants.abilities),
    skillsOrExpertise: p.skills.orExpertise ? [...p.skills.fixed] : [],
    proficiencies: {
      ...rider.proficiencies,
      skills: p.skills.orExpertise ? [] : [...p.skills.fixed],
      weapons: [...p.weapons],
      armor: [...p.armor],
      savingThrows: [...p.savingThrows],
      tools: [...p.tools],
      languages: [...grants.languages],
    },
  };
}

/** Ein Rider je Merkmal mit gefülltem `grants` — `{}` heißt „geprüft, gewährt nichts". */
export function declaredGrantRiders(features: readonly DeclaredGrantSource[]): FeatureRider[] {
  const out: FeatureRider[] = [];
  // Dasselbe Merkmal erreicht den Flow aus mehreren Richtungen — ohne Guard doppelt.
  const seen = new Set<string>();
  for (const f of features) {
    if (!f.grants || isEmptyFeatureGrant(f.grants)) continue;
    const id = featureIdOf(f);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(withGrant(emptyRider(f), f.grants));
  }
  return out;
}
