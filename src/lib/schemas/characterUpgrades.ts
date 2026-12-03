/**
 * Die versionierte Upgrade-Pipeline der Charakterdateien: sie laufen beim Laden im
 * Speicher, in die DATEI schreibt sie erst die sichtbare Aktion pro Charakter.
 */
import { migrateSourceKey } from './source';
import { parseClassLevelText } from './classLevelText';
import { presentationFromGender } from './presentation';
import { CHARACTER_VERSION } from './characterSchema';

export interface CharacterUpgrade {
  /** Version, die dieser Schritt herstellt. */
  to: number;
  /** Erscheint im Upgrade-Protokoll. */
  label: string;
  apply: (c: Record<string, unknown>) => void;
}

/** Altes Bogen-Feld → Attributs-Schlüssel; `str`/`int`/`cha` behalten ihre Schreibweise. */
const OLD_ABILITY_FIELDS: Record<string, string> = { str: 'str', ges: 'dex', kon: 'con', int: 'int', wei: 'wis', cha: 'cha' };
const OLD_MOD_FIELDS: Record<string, string> = { strMod: 'str', gesMod: 'dex', konMod: 'con', intMod: 'int', weiMod: 'wis', chaMod: 'cha' };
const OLD_SAVE_PROF_FIELDS: Record<string, string> = { strSaveProf: 'str', gesSaveProf: 'dex', konSaveProf: 'con', intSaveProf: 'int', weiSaveProf: 'wis', chaSaveProf: 'cha' };

/**
 * Verschachtelt EIN Attributs-Feldtrio (Werte/Mods/Rettungswurf-Häkchen). Bereits vorhandene
 * verschachtelte Werte gehen vor — so bleibt ein teilweise umgestellter Charakter
 * (`gemischt`) unverfälscht, und ein zweiter Lauf ändert nichts mehr (Idempotenz). Die alten
 * Felder verschwinden in jedem Fall, sonst läse eine spätere Bearbeitung aus der Altkopie.
 */
function mergeAbilityFields(c: Record<string, unknown>, targetKey: string, fieldMap: Record<string, string>): void {
  const existing = c[targetKey];
  const merged: Record<string, unknown> =
    existing && typeof existing === 'object' && !Array.isArray(existing) ? { ...(existing as Record<string, unknown>) } : {};
  for (const [oldField, newKey] of Object.entries(fieldMap)) {
    if (!(newKey in merged) && oldField in c) merged[newKey] = c[oldField];
    delete c[oldField];
  }
  if (Object.keys(merged).length) c[targetKey] = merged;
}

/** Bibliotheks-Keys, deren Herkunft sich geändert hat: alter Präfix → neuer. */
const MOVED_KEYS: [string, string][] = [['phb-2024_fairy', 'homebrew-sam_fairy']];

const movedKey = (key: string): string => {
  for (const [from, to] of MOVED_KEYS) if (key === from || key.startsWith(`${from}_`)) return to + key.slice(from.length);
  return key;
};

/**
 * Ein `spells`-Altblock, aus dem `legacySpellcasting` nichts machen würde: SG und Angriffsbonus
 * erscheinen dort nur zusammen mit Klasse oder Attribut.
 */
function isEmptySpellsBlock(sp: Record<string, unknown>): boolean {
  const text = (v: unknown): boolean => typeof v === 'string' && v.trim() !== '';
  const nonEmpty = (v: unknown): boolean => Array.isArray(v) && v.length > 0;
  const slots = Array.isArray(sp.slots) ? (sp.slots as { total?: unknown }[]) : [];
  const levels = sp.byLevel && typeof sp.byLevel === 'object' ? Object.values(sp.byLevel) : [];
  return (
    !text(sp.spellcastingClass) && !text(sp.spellcastingAbility) &&
    !slots.some((s) => typeof s?.total === 'number' && s.total > 0) &&
    !nonEmpty(sp.cantrips) && !levels.some(nonEmpty)
  );
}

/** Jedes `sourceKey` im Charakter, egal wie tief — Volk, Merkmals-Links, Wahlen. */
function moveSourceKeys(node: unknown): void {
  if (Array.isArray(node)) return node.forEach(moveSourceKeys);
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (typeof o.sourceKey === 'string') o.sourceKey = movedKey(o.sourceKey);
  for (const v of Object.values(o)) moveSourceKeys(v);
}

// Ein neuer Schritt heißt: `CHARACTER_VERSION` (characterSchema.ts) erhöhen und GENAU EINEN Schritt mit dieser
// `to` ergänzen. Sein `apply` muss idempotent UND inhaltlich abgesichert sein — Altbestand
// trägt oft keine oder eine zu niedrige `_version`, obwohl die Umstellung schon lief.
export const CHARACTER_UPGRADES: CharacterUpgrade[] = [
  {
    to: 2,
    label: 'Freitext-Klasse → strukturierte Klassen-Einträge',
    apply: (c) => {
      // Nur wenn noch keine gepflegt sind, damit bereits umgestellte Charaktere unberührt bleiben.
      const hasClasses = Array.isArray(c.classes) && c.classes.length > 0;
      if (hasClasses || typeof c.classLevel !== 'string' || !c.classLevel.trim()) return;
      const parsed = parseClassLevelText(c.classLevel);
      if (parsed.length) c.classes = parsed;
    },
  },
  {
    to: 3,
    label: 'Volk/Hintergrund → Bibliotheks-Links, Key-Präfixe aktualisiert',
    apply: (c) => {
      // `sourceKey` bleibt leer, bis der Bibliotheks-Picker im Editor greift.
      const sp = c.species as { sourceKey?: string; name?: string } | undefined;
      const hasSpecies = sp && typeof sp === 'object' && ((sp.sourceKey ?? '').trim() || (sp.name ?? '').trim());
      if (!hasSpecies && typeof c.race === 'string' && c.race.trim())
        c.species = { sourceKey: '', name: c.race.trim() };

      const bg = c.backgroundRef as { sourceKey?: string; name?: string } | undefined;
      const hasBackground = bg && typeof bg === 'object' && ((bg.sourceKey ?? '').trim() || (bg.name ?? '').trim());
      if (!hasBackground && typeof c.background === 'string' && c.background.trim())
        c.backgroundRef = { sourceKey: '', name: c.background.trim() };

      for (const cls of (Array.isArray(c.classes) ? c.classes : []) as Record<string, unknown>[]) {
        if (cls?.sourceKey) cls.sourceKey = migrateSourceKey(cls.sourceKey as string);
        if (cls?.subclassKey) cls.subclassKey = migrateSourceKey(cls.subclassKey as string);
      }
      const species = c.species as Record<string, unknown> | undefined;
      if (species?.sourceKey) species.sourceKey = migrateSourceKey(species.sourceKey as string);
      if (species?.subspeciesKey) species.subspeciesKey = migrateSourceKey(species.subspeciesKey as string);
      const background = c.backgroundRef as Record<string, unknown> | undefined;
      if (background?.sourceKey) background.sourceKey = migrateSourceKey(background.sourceKey as string);
      // Schritt 4 zieht references.feats nach features um; hier liegt es noch am alten Ort.
      const refs = c.references as { feats?: Record<string, unknown>[] } | undefined;
      for (const f of refs?.feats ?? []) {
        if (f?.sourceKey) f.sourceKey = migrateSourceKey(f.sourceKey as string);
      }
    },
  },
  {
    to: 4,
    label: 'Talent-Referenzen → Merkmals-Ledger (references.feats → features)',
    apply: (c) => {
      const refs = c.references as { feats?: Record<string, unknown>[] } | undefined;
      const legacy = (refs?.feats ?? []).map((f) => ({
        sourceKey: migrateSourceKey((f?.sourceKey as string) ?? ''),
        name: (f?.name as string) ?? '',
        choice: '',
        ...(typeof f?.gainedAt === 'number' ? { gainedAt: f.gainedAt } : {}),
        desc: (f?.desc as string) ?? '',
      }));
      // Was schon in `features` steht, bleibt und wird nicht dupliziert.
      const existing = (Array.isArray(c.features) ? c.features : []) as { sourceKey?: string; name?: string }[];
      const known = new Set(existing.map((e) => `${e.sourceKey ?? ''}|${e.name ?? ''}`));
      c.features = [...existing, ...legacy.filter((e) => !known.has(`${e.sourceKey}|${e.name}`))];
      delete c.references;
    },
  },
  {
    to: 5,
    label: 'Zauber: Zaubertricks als Objektliste (Vorbereitung Key-Verknüpfung)',
    apply: (c) => {
      const sp = c.spells as Record<string, unknown> | undefined;
      if (!sp || typeof sp !== 'object' || !Array.isArray(sp.cantrips)) return;
      // Nur Strings wandeln; Keys werden NICHT erfunden — `sourceKey` bleibt leer und
      // löst zur Laufzeit über den Namen auf.
      sp.cantrips = (sp.cantrips as unknown[]).map((x) => (typeof x === 'string' ? { name: x } : x));
    },
  },
  {
    to: 6,
    label: 'Merkmals-Wahl: deutsches Label nach choiceDe',
    apply: (c) => {
      // Kopieren statt verschieben: `choice` ist an sechs Stellen der Diskriminator
      // „Wahl-Eintrag vs. Talent-Link", leeren würde diese Aufteilung still umwerfen.
      const features = Array.isArray(c.features) ? (c.features as Record<string, unknown>[]) : [];
      for (const f of features) {
        if (!f || typeof f !== 'object') continue;
        const choice = typeof f.choice === 'string' ? f.choice : '';
        const choiceDe = typeof f.choiceDe === 'string' ? f.choiceDe : '';
        if (choice.trim() && !choiceDe.trim()) f.choiceDe = choice;
      }
    },
  },
  {
    to: 7,
    label: 'Zauberquellen: Attribut ins Merkmals-Ledger, Instanz-Id nach Vergabe-Stufe',
    apply: (c) => {
      const block = c.spellcasting as { sources?: Record<string, Record<string, unknown>> } | undefined;
      const sources = block?.sources;
      if (!sources || typeof sources !== 'object') return;
      const features = Array.isArray(c.features) ? (c.features as Record<string, unknown>[]) : [];
      const answered = (key: string, value: string): boolean =>
        features.some(
          (f) => f?.sourceKey === key && String(f.choice ?? '').trim().toLowerCase() === value.toLowerCase(),
        );

      /**
       * Vergabe-Stufen der Talent-Links eines Keys, in DATEI-Reihenfolge — das war die alte
       * Zuordnung: der erste Link bekam den blanken Key, der zweite `#2`. Ein `#n`, dessen
       * Link fehlt, bleibt stehen und verwaist; im Bestand gibt es keins.
       */
      const gainsOf = (key: string): number[] =>
        features
          .filter((f) => f?.sourceKey === key && !String(f.choice ?? '').trim())
          .map((f) => (typeof f.gainedAt === 'number' ? f.gainedAt : 1));

      /** Wie `pruneSpellcasting`: ein Block, dessen einziger Inhalt die Bindung war, trägt nichts. */
      const carries = (state: Record<string, unknown>): boolean => {
        const values = (field: unknown): unknown[] =>
          field && typeof field === 'object' ? Object.values(field as Record<string, unknown>) : [];
        return (
          values(state.picks).some((keys) => Array.isArray(keys) && keys.length > 0) ||
          values(state.uses).some((n) => typeof n === 'number' && n > 0)
        );
      };

      const next: Record<string, Record<string, unknown>> = {};
      const used = new Set<string>();
      for (const [id, state] of Object.entries(sources)) {
        // `bindings` war die Kopie einer Ledger-Antwort; fehlt sie dort, wird sie nachgetragen.
        const ability = (state.bindings as { ability?: unknown } | undefined)?.ability;
        delete state.bindings;

        const hash = /^(.*)#(\d+)$/.exec(id);
        const gains = hash ? gainsOf(hash[1]) : [];
        const at = hash ? gains[Number(hash[2]) - 1] : undefined;
        const renamed = at !== undefined && at > Math.min(...gains) ? `${hash![1]}@${at}` : id;
        const target = used.has(renamed) ? id : renamed;
        used.add(target);
        if (carries(state)) next[target] = state;

        if (typeof ability !== 'string' || !ability.trim()) continue;
        const featureKey = target.split(/[@#]/)[0];
        if (answered(featureKey, ability)) continue;
        features.push({
          sourceKey: featureKey,
          name: '',
          choice: ability,
          choiceDe: ability,
          gainedAt: Number(/@(\d+)$/.exec(target)?.[1] ?? 1),
          desc: '',
        });
      }
      block!.sources = next;
      if (features.length) c.features = features;
    },
  },
  {
    to: 8,
    label: 'Attribute: deutsche Bogen-Felder → abilities/mods/saveProfs (englisch, verschachtelt)',
    apply: (c) => {
      mergeAbilityFields(c, 'abilities', OLD_ABILITY_FIELDS);
      mergeAbilityFields(c, 'mods', OLD_MOD_FIELDS);
      mergeAbilityFields(c, 'saveProfs', OLD_SAVE_PROF_FIELDS);
      for (const atk of Array.isArray(c.attacks) ? (c.attacks as Record<string, unknown>[]) : []) {
        if (atk && typeof atk === 'object' && atk.ability === 'ges') atk.ability = 'dex';
      }
    },
  },
  {
    to: 9,
    label: 'Geschlecht → Äußeres (das Freitextfeld entfällt)',
    apply: (c) => {
      const personal = c.personal as Record<string, unknown> | undefined;
      if (!personal || typeof personal !== 'object' || !('geschlecht' in personal)) return;
      const gender = String(personal.geschlecht ?? '').trim();
      delete personal.geschlecht;
      if (!gender) return;
      const look = presentationFromGender(gender);
      if (look && !c.presentation) c.presentation = look;
      // Ohne passendes Äußeres ginge der Wert sonst verloren — er wandert ins Aussehen.
      else if (!look) personal.aussehen = [`Geschlecht: ${gender}`, String(personal.aussehen ?? '').trim()].filter(Boolean).join('\n');
    },
  },
  {
    to: 10,
    label: 'Fee: Bibliotheks-Key phb-2024_fairy → homebrew-sam_fairy (steht nicht im PHB 2024)',
    apply: (c) => moveSourceKeys(c),
  },
  {
    to: 11,
    label: 'Zauber: leeren Altblock „spells" verwerfen',
    apply: (c) => {
      const sp = c.spells;
      if (sp && typeof sp === 'object' && !Array.isArray(sp) && isEmptySpellsBlock(sp as Record<string, unknown>))
        delete c.spells;
    },
  },
];

/** Ohne `_version` gilt 1 — so waren die Dateien, bevor es das Feld gab. */
export function characterVersionOf(raw: unknown): number {
  const v = (raw as { _version?: unknown } | null)?._version;
  return typeof v === 'number' && v >= 1 ? Math.floor(v) : 1;
}

export interface CharacterUpgradeResult {
  data: Record<string, unknown>;
  fromVersion: number;
  /** Ziel, nicht Ergebnis: gestempelt wird `data._version`. */
  toVersion: number;
  applied: string[];
  /** Der Schritt, der an diesen Daten scheiterte — ab ihm bleibt der Stempel stehen. */
  failed: string;
}

/**
 * Wirft nie: ein Schritt, der an kaputten Daten scheitert, hält die Pipeline an, statt die
 * Datei unlesbar zu machen. **Der Stempel bleibt dann VOR ihm** — sonst wäre die Version die
 * Behauptung einer Umstellung, die nie lief, und der Schritt käme nie wieder dran.
 */
export function upgradeCharacter(raw: unknown): CharacterUpgradeResult {
  const empty = { data: {}, fromVersion: CHARACTER_VERSION, toVersion: CHARACTER_VERSION, applied: [], failed: '' };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;

  const data = { ...(raw as Record<string, unknown>) };
  const fromVersion = characterVersionOf(data);
  const applied: string[] = [];
  let reached = fromVersion;
  let failed = '';

  for (const step of CHARACTER_UPGRADES) {
    if (step.to <= fromVersion) continue;
    try {
      step.apply(data);
    } catch {
      failed = step.label;
      break;
    }
    applied.push(step.label);
    reached = step.to;
  }
  data._version = failed ? reached : CHARACTER_VERSION;
  return { data, fromVersion, toVersion: CHARACTER_VERSION, applied, failed };
}

export interface PendingCharacterUpgrade {
  fromVersion: number;
  toVersion: number;
  /** Beschreibungen der Schritte, die greifen würden. Leer = nur der Versionsstempel fehlt. */
  applied: string[];
  /** Gesetzt, wenn ein Schritt an der Datei scheitert; sie bleibt dann unter `toVersion`. */
  failed: string;
}

/**
 * Der Vergleich braucht den Schnappschuss VOR dem Upgrade: `upgradeCharacter` kopiert nur
 * flach, seine Schritte mutieren verschachtelte Objekte von `raw` mit — hinterher
 * serialisiert sähen Feld-Umschreibungen identisch aus und die Datei bliebe veraltet.
 */
export function pendingCharacterUpgrade(raw: unknown): PendingCharacterUpgrade | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const before = JSON.stringify(raw);
  const fromVersion = characterVersionOf(raw);
  const result = upgradeCharacter(raw);
  // Ein scheiternder Schritt ändert nichts und wäre ohne diese Meldung unsichtbar.
  if (!result.failed && before === JSON.stringify(result.data)) return null;
  return { fromVersion, toVersion: result.toVersion, applied: result.applied, failed: result.failed };
}

/** Eintritt für `normalizeCharacter`/`parseCharacter`, bevor das Schema greift. */
export function migrateCharacterLegacy(raw: unknown): Record<string, unknown> {
  return upgradeCharacter(raw).data;
}
