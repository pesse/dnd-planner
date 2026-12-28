/** Was das Zurücknehmen eines Aufstiegs ändert, in Worten. */
import type { CharacterPatch, LevelLogEntry } from '../schemas/levelLog';
import { ABILITY_LABEL, type AbilityKey } from '../schemas/abilities';
import { SKILL_DEFS } from '../schemas/skills';
import { matchFeatEntry, featDisplayName } from '../domain/feats';
import { classOf, type RulesContext } from '../domain/rulesContext';
import { spellInfoByKey } from '../domain/spells';

const FIELD_LABEL: Record<string, string> = {
  hpMax: 'Trefferpunkte (Maximum)',
  hpDiceTotal: 'Summe der Trefferwürfel',
  proficiencyBonus: 'Übungsbonus',
  speed: 'Bewegungsrate',
  alleskoenner: 'Alleskönner',
  features: 'Merkmals-Wahl',
  optionPicks: 'Option',
  pinnedFeatures: 'Angeheftetes Merkmal',
  spellcasting: 'Zauber',
  tools: 'Werkzeug',
  languages: 'Sprache',
  classFeatures: 'Klassenmerkmale-Text',
  'personal.rassenmerkmale': 'Volksmerkmale-Text',
  'personal.sizeCat': 'Größe',
  'proficiencies.simpleWeapons': 'Einfache Waffen',
  'proficiencies.martialWeapons': 'Kriegswaffen',
  'proficiencies.individualWeapons': 'Waffenübung',
  'proficiencies.otherWeapons': 'Weitere Waffenübungen',
  'proficiencies.lightArmor': 'Leichte Rüstung',
  'proficiencies.mediumArmor': 'Mittelschwere Rüstung',
  'proficiencies.heavyArmor': 'Schwere Rüstung',
  'proficiencies.shields': 'Schilde',
};

export function fieldLabel(path: readonly string[]): string {
  const [root, key, sub] = path;
  if (root === 'abilities') return ABILITY_LABEL[key as AbilityKey] ?? key;
  if (root === 'saveProfs') return `Rettungswurf ${ABILITY_LABEL[key as AbilityKey] ?? key}`;
  if (root === 'skills') {
    const label = SKILL_DEFS.find((d) => d.key === key)?.label ?? key;
    return sub === 'exp' ? `Expertise ${label}` : label;
  }
  return FIELD_LABEL[path.join('.')] ?? FIELD_LABEL[root] ?? path.join('.');
}

export function valueText(value: unknown): string {
  if (value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'ja' : 'nein';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

type NameSource = Pick<RulesContext, 'spells' | 'feats' | 'classes'>;

function featureName(key: string, rules: NameSource): string {
  for (const c of rules.classes.values()) {
    const f = c.features.find((x) => x.key === key);
    if (f) return f.nameDe || f.name;
  }
  return key;
}

/** Ein Listeneintrag mit dem Namen aus der Bibliothek. */
export function itemText(path: readonly string[], value: unknown, rules: NameSource | null): string {
  if (typeof value === 'string') {
    if (!rules) return value;
    if (path[0] === 'spellcasting') return spellInfoByKey(rules.spells, value)?.name ?? value;
    return path[0] === 'pinnedFeatures' ? featureName(value, rules) : value;
  }
  const v = value as { choiceDe?: string; choice?: string; valueDe?: string; value?: string; name?: string; sourceKey?: string } | null;
  const chosen = v?.choiceDe || v?.choice || v?.valueDe || v?.value;
  if (chosen) return chosen;
  const feat = rules && matchFeatEntry(rules.feats, { sourceKey: v?.sourceKey, name: v?.name });
  return feat ? featDisplayName(feat) : v?.name || v?.sourceKey || valueText(value);
}

function patchLines(p: CharacterPatch, rules: NameSource | null): string[] {
  const label = fieldLabel(p.path);
  switch (p.kind) {
    case 'created': return [];
    case 'value': return [`${label}: ${valueText(p.after)} → ${valueText(p.before)}`];
    case 'lines': {
      const n = p.added.filter((a) => a.value !== '').length;
      return n ? [`${label}: ${n} ${n === 1 ? 'Zeile entfällt' : 'Zeilen entfallen'}`] : [];
    }
    case 'list': {
      // Ein nur verschobener Eintrag steht auf beiden Seiten und ändert für den Spieler nichts.
      const texts = (items: typeof p.added) => items.map((i) => itemText(p.path, i.value, rules));
      const [gone, back] = [texts(p.added), texts(p.removed)];
      return [
        ...gone.filter((t) => !back.includes(t)).map((t) => `${label}: ${t} entfällt`),
        ...back.filter((t) => !gone.includes(t)).map((t) => `${label}: ${t} kommt zurück`),
      ];
    }
  }
}

export function undoLines(entry: LevelLogEntry, conflictIds: ReadonlySet<string>, rules: NameSource | null): string[] {
  const { subclass } = entry.inputs;
  const className = (rules && classOf(rules, entry.classKey)?.nameDe) || entry.className;
  return [
    entry.fromLevel ? `${className}: Stufe ${entry.toLevel} → ${entry.fromLevel}` : `Klasse ${className} entfällt`,
    ...(subclass ? [`Subklasse ${subclass.name} entfällt`] : []),
    ...entry.patches.filter((p) => !conflictIds.has(p.path.join('.'))).flatMap((p) => patchLines(p, rules)),
  ];
}
