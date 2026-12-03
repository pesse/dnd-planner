/**
 * Deklarationen als deutsche Kurzzeilen für die eingeklappten Zeilen der Bibliotheks-Editoren.
 * Vollständig statt hübsch: was hier fehlt, ist im eingeklappten Editor unsichtbar.
 */
import type { CastOption, CastingGrant, Quota } from '../schemas/casting';
import type { ChoiceOption, FeatureChoiceGrant, FeatureChoiceKind, OptionPrerequisite } from '../schemas/featureChoice';
import type { FeatureGrant } from '../schemas/grants';
import type { ResourceGrant, ResourceRecharge } from '../schemas/resource';
import type { DeclarationFields } from '../domain/declaredFeature';
import { filledGrantFields } from '../domain/declaration/grants';
import { FEAT_CATEGORY_DE } from '../schemas/vocabulary';

export type ChipTone = 'choice' | 'mech' | 'cast' | 'resource' | 'note' | 'open';

export interface SummaryChip {
  text: string;
  tone: ChipTone;
}

export const CHOICE_KIND_DE: Record<FeatureChoiceKind, string> = {
  weaponMastery: 'Waffenbeherrschung',
  featCategory: 'Talent-Kategorie',
  spellcasting: 'Zauberwirken',
  spellAccess: 'Zauber-Zugang',
  optionList: 'Optionsliste (Zweigwahl)',
  optionPool: 'Options-Pool (Editor-Wahl)',
  expertise: 'Expertise',
  skillProficiency: 'Fertigkeitsübung',
  languages: 'Sprachen',
  toolProficiency: 'Werkzeug-Übung',
  characterProperty: 'Grundeigenschaft',
  abilityIncrease: 'Attributserhöhung',
  savingThrowProficiency: 'Rettungswurf-Übung',
};

/** Über `keyof FeatureGrant` total: ein neues Grant-Feld ohne Label bricht den Build. */
export const GRANT_FIELD_DE: { [K in keyof FeatureGrant]-?: string } = {
  proficiencies: 'Übungen',
  languages: 'Sprachen',
  abilities: 'Attribute',
  extraCantrips: 'Zaubertricks',
  extraPreparedCount: 'Vorbereitet',
  perLevel: 'TP je Stufe',
  hpMaxBonus: 'TP',
  halfProficiencySkills: 'Alleskönner',
  properties: 'Grundeigenschaften',
  armorClass: 'RK',
  attack: 'Angriff',
  savingThrow: 'Rettungswurf',
  aura: 'Aura',
  defenses: 'Resistenz/Immunität',
  speeds: 'Bewegung',
  senses: 'Sinne',
  initiative: 'Initiative',
  checks: 'Würfe',
  criticalHit: 'Krit',
  attunementLimit: 'Einstimmung',
};

const RECHARGE_DE: Record<ResourceRecharge, string> = {
  'long-rest': 'lange Rast',
  'short-rest': 'kurze Rast',
  dawn: 'Morgengrauen',
  none: 'kein Auffüllen',
};

function grantFieldDetail(g: FeatureGrant, k: keyof FeatureGrant): string {
  switch (k) {
    case 'languages':
      return g.languages.join(', ');
    case 'abilities':
      return g.abilities.map((a) => `${a.ability.slice(0, 3).toUpperCase()} +${a.amount}`).join(', ');
    case 'extraCantrips':
      return `+${g.extraCantrips}`;
    case 'extraPreparedCount':
      return `+${g.extraPreparedCount}`;
    case 'perLevel':
      return `+${g.perLevel.hpMax}`;
    case 'hpMaxBonus':
      return `+${g.hpMaxBonus}`;
    case 'criticalHit':
      return `ab ${g.criticalHit}`;
    case 'attunementLimit':
      return String(g.attunementLimit);
    case 'attack': {
      const count = g.attack.find((a) => a.kind === 'attackCount');
      return count && count.kind === 'attackCount' ? `${count.count}×` : '';
    }
    default:
      return '';
  }
}

export function grantChips(g: FeatureGrant): SummaryChip[] {
  return filledGrantFields(g).map((k) => {
    const detail = grantFieldDetail(g, k);
    return { text: detail ? `${GRANT_FIELD_DE[k]} ${detail}` : GRANT_FIELD_DE[k], tone: 'mech' };
  });
}

function castOptionDe(c: CastOption): string {
  switch (c.kind) {
    case 'at-will':
      return 'nach Belieben';
    case 'slots':
      return c.pool === 'pact' ? 'Paktplatz' : 'Zauberplatz';
    case 'uses':
      return `${typeof c.count === 'number' ? c.count : '?'}× je ${RECHARGE_DE[c.per]}`;
    case 'resource':
      return c.labelDe || c.resource?.pool || 'Vorrat';
    case 'ritual':
      return 'Ritual';
  }
}

export function quotaText(q: Quota): string {
  const what = q.pool.names?.length
    ? q.pool.names.join(', ')
    : q.pool.lists?.length
      ? `Liste ${q.pool.lists.join('/')}`
      : 'Zauber';
  const grade = Array.isArray(q.levels) ? ` Grad ${q.levels.join('/')}` : '';
  const since = q.since ? ` ab St. ${q.since}` : '';
  const how = q.cast.length ? ` · ${q.cast.map(castOptionDe).join(' oder ')}` : '';
  return `${what}${grade}${since}${how}`;
}

/** Die Kontingente, die an der Wahl `pick` einer Option hängen (`when.pick`). */
export const quotasForPick = (c: CastingGrant | undefined, pick: string): Quota[] =>
  (c?.quotas ?? []).filter((q) => q.when?.pick === pick);

/** Die Kontingente des Merkmals selbst — ohne die, die an einer Optionswahl hängen. */
const ownQuotas = (c: CastingGrant): Quota[] => c.quotas.filter((q) => !q.when?.pick);

export function castingChips(c: CastingGrant): SummaryChip[] {
  const own = ownQuotas(c).map((q): SummaryChip => ({ text: `Zauber: ${quotaText(q)}`, tone: 'cast' }));
  const bound = c.quotas.length - ownQuotas(c).length;
  if (bound) own.push({ text: `${bound} Zauber-Kontingente an Optionen`, tone: 'cast' });
  if (c.patches.length) own.push({ text: `${c.patches.length} Patch(es) an fremden Kontingenten`, tone: 'cast' });
  if (!own.length) own.push({ text: 'Zauberwirken ohne Kontingent', tone: 'cast' });
  return own;
}

export function resourceChips(r: ResourceGrant): SummaryChip[] {
  const pools = r.pools.map(
    (p): SummaryChip => ({ text: `Vorrat: ${p.labelDe || p.id} · ${RECHARGE_DE[p.recharge]}`, tone: 'resource' }),
  );
  if (r.mods.length) pools.push({ text: `${r.mods.length} Zuschlag auf fremden Vorrat`, tone: 'resource' });
  return pools;
}

export function prerequisiteText(p: OptionPrerequisite | undefined): string {
  if (!p) return '';
  const parts = p.level > 1 ? [`ab Stufe ${p.level}`] : [];
  if (p.options?.length) parts.push(p.options.join(', '));
  return parts.join(' · ');
}

function choiceChip(c: FeatureChoiceGrant): SummaryChip {
  const label = c.kind === 'featCategory' && c.featCategory ? FEAT_CATEGORY_DE[c.featCategory] : CHOICE_KIND_DE[c.kind];
  const n = c.kind === 'optionList' || c.kind === 'optionPool' ? ` (${c.options.length} Optionen)` : '';
  return { text: `Wahl: ${label}${n}`, tone: 'choice' };
}

export function optionChips(o: ChoiceOption, casting: CastingGrant | undefined): SummaryChip[] {
  const chips = o.grants ? grantChips(o.grants) : [];
  for (const row of o.spells) chips.push({ text: `Zauber ab St. ${row.level}: ${row.names.join(', ')}`, tone: 'cast' });
  for (const q of quotasForPick(casting, o.value)) chips.push({ text: `Zauber: ${quotaText(q)}`, tone: 'cast' });
  return chips;
}

/**
 * Leer heißt zweierlei: nie angesehen (KI-Kette) oder geprüft ohne Wirkung — die eingeklappte
 * Zeile muss das unterscheiden, sonst sieht eine Abdeckungslücke aus wie ein fertiges Merkmal.
 */
export function declarationChips(f: DeclarationFields): SummaryChip[] {
  const chips: SummaryChip[] = [];
  for (const c of f.grantsChoice ?? []) chips.push(choiceChip(c));
  if (f.grants) chips.push(...grantChips(f.grants));
  if (f.grantsSpells) chips.push({ text: 'Zauberliste (Tabelle im Text)', tone: 'cast' });
  if (f.grantsCasting) chips.push(...castingChips(f.grantsCasting));
  if (f.grantsResource) chips.push(...resourceChips(f.grantsResource));
  if (f.grantsSubclass) chips.push({ text: 'Unterklassenwahl', tone: 'choice' });
  if (f.sheetNoteDe?.trim()) chips.push({ text: 'Bogenzeile', tone: 'note' });
  else if (f.aiInterpretsRest) chips.push({ text: 'Bogenzeile aus Beschreibung', tone: 'note' });

  const declared = Object.entries(f).some(([k, v]) => k.startsWith('grants') && v !== undefined);
  if (!declared) return f.sheetNoteDe?.trim() ? chips : [{ text: 'Undeklariert', tone: 'open' }];
  if (!chips.length) return [{ text: 'Geprüft · ohne Mechanik', tone: 'note' }];
  return chips;
}
