/**
 * Die Effekte, die der Mechanik-Editor einzeln einblendet. Über `keyof FeatureGrant` total:
 * ein neues Grant-Feld ohne Gruppe ist ein Compile-Fehler statt eines unsichtbaren Felds.
 */
import { featureGrantSchema, type FeatureGrant } from '$lib/schemas/grants';
import { filledGrantFields } from '$lib/services/declaration/grants';

export type GrantField = keyof FeatureGrant;

/** Gruppen mit eigenem Formular; alle übrigen Felder bekommen das Schema-Formular. */
const FORM_GROUPS = ['proficiencies', 'languages', 'abilities', 'spells', 'hp', 'halfProficiencySkills', 'properties', 'criticalHit', 'attunementLimit'] as const;
type FormGroup = (typeof FORM_GROUPS)[number];
type JsonField = Exclude<GrantField, FormGroup | 'extraCantrips' | 'extraPreparedCount' | 'perLevel' | 'hpMaxBonus'>;
export type GroupId = FormGroup | JsonField;

const GROUP_OF: { [K in GrantField]-?: GroupId } = {
  proficiencies: 'proficiencies',
  languages: 'languages',
  abilities: 'abilities',
  extraCantrips: 'spells',
  extraPreparedCount: 'spells',
  perLevel: 'hp',
  hpMaxBonus: 'hp',
  halfProficiencySkills: 'halfProficiencySkills',
  properties: 'properties',
  criticalHit: 'criticalHit',
  attunementLimit: 'attunementLimit',
  armorClass: 'armorClass',
  attack: 'attack',
  savingThrow: 'savingThrow',
  aura: 'aura',
  defenses: 'defenses',
  speeds: 'speeds',
  senses: 'senses',
  initiative: 'initiative',
  checks: 'checks',
};

export interface EffectGroup {
  id: GroupId;
  label: string;
  fields: GrantField[];
  /** Ohne eigenes Formular: das Formular leitet `SchemaField` aus dem Zod-Schema ab. */
  json: boolean;
}

const LABEL: Record<GroupId, string> = {
  proficiencies: 'Übungen',
  languages: 'Sprachen',
  abilities: 'Attributserhöhung',
  spells: 'Zusätzliche Zauber',
  hp: 'Trefferpunkte',
  halfProficiencySkills: 'Alleskönner',
  properties: 'Grundeigenschaften',
  criticalHit: 'Kritischer Treffer',
  attunementLimit: 'Einstimmungsgrenze',
  armorClass: 'Rüstungsklasse',
  attack: 'Angriff',
  savingThrow: 'Rettungswurf',
  aura: 'Aura',
  defenses: 'Resistenz / Immunität',
  speeds: 'Bewegung',
  senses: 'Sinne',
  initiative: 'Initiative',
  checks: 'Attributs- und Fertigkeitswürfe',
};

const ALL_FIELDS = Object.keys(GROUP_OF) as GrantField[];

export const EFFECT_GROUPS: EffectGroup[] = (Object.keys(LABEL) as GroupId[]).map((id) => ({
  id,
  label: LABEL[id],
  fields: ALL_FIELDS.filter((f) => GROUP_OF[f] === id),
  json: !(FORM_GROUPS as readonly string[]).includes(id),
}));

export const filledGroups = (g: FeatureGrant): Set<GroupId> => new Set(filledGrantFields(g).map((f) => GROUP_OF[f]));

const EMPTY = featureGrantSchema.parse({});

/** Setzt die Felder der Gruppe auf ihre Schema-Vorgabe — „gewährt das nicht". */
export function clearGroup(g: FeatureGrant, group: EffectGroup): void {
  for (const f of group.fields) (g as Record<string, unknown>)[f] = structuredClone(EMPTY[f]);
}
