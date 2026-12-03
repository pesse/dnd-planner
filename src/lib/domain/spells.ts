/** Zauber-Einträge der Bibliothek und wie Namen, Klassen und Verweise auf sie treffen. */
import { normName } from '../utils/text';
import { buildNameIndex, matchByRef, type NameIndex } from '../platform/nameIndex';

export interface SpellInfo {
  name: string;
  /** Kanonischer englischer SRD-Name (für EN↔DE-Matching); leer, wenn nicht hinterlegt. */
  name_en?: string;
  /** Aus der Datei oder abgeleitet (`spellKeyOf`) — nur ohne Namen leer. */
  key?: string;
  /** Key-Präfix; nur für die Ableitung nötig. */
  source?: string;
  level: number;
  classes: string[];
  school: string;
  /** Als Ritual wirkbar; fehlt bei Indizes, die vor dem Feld gebaut wurden. */
  ritual?: boolean;
  concentration?: boolean;
  /** Wortlaut der Wirkzeit („Bonusaktion"). */
  casting_time?: string;
  /** Wortlaut der Reichweite („36 Meter“). */
  range?: string;
  /** Die Buchstaben der Komponenten, „VSM". */
  components?: string;
  materials?: string;
  path: string;
  /** Ungeprüft aus der Datei — gelesen wird über `spellAttackOf`/`spellRidersOf`. */
  attack?: unknown;
  attackEffects?: unknown;
}

/**
 * Zwei Dateien mit demselben `key` (z. B. dasselbe Paket zweimal installiert) sind EIN Zauber —
 * sonst hängen an einem Pick zwei Chips. Keylose Einträge bleiben alle stehen: ihr `key` ist `''`.
 */
export function dedupeSpellsByKey(spells: SpellInfo[]): SpellInfo[] {
  const seen = new Set<string>();
  return spells.filter((s) => {
    if (!s.key) return true;
    if (seen.has(s.key)) return false;
    seen.add(s.key);
    return true;
  });
}

export function spellInfoByKey(library: readonly SpellInfo[], key: string): SpellInfo | undefined {
  return key ? library.find((s) => s.key === key) : undefined;
}

/**
 * **Zauberer = sorcerer, Magier = wizard**; maßgeblich ist `DE_TO_SLUG` in
 * `domain/core/classProgression.ts`. Die Verwechslung filtert die Zauberauswahl eines
 * Zauberers auf die Magier-Liste.
 */
const CLASS_MAP: Record<string, string> = {
  'magier': 'wizard',
  'zauberer': 'sorcerer', 'blutmagier': 'sorcerer', 'hexer': 'sorcerer',
  'kleriker': 'cleric', 'priester': 'cleric',
  'druide': 'druid',
  'barde': 'bard',
  'waldläufer': 'ranger', 'waldlaeufer': 'ranger',
  'hexenmeister': 'warlock',
  'paladin': 'paladin',
  'barbar': 'barbarian', 'barbar(in)': 'barbarian',
  'kämpfer': 'fighter', 'kaempfer': 'fighter',
  'schurke': 'rogue',
  'mönch': 'monk', 'moench': 'monk',
};

/**
 * Die Namen für den Teilstring-Pass, LÄNGSTE zuerst: „Blutmagier Stufe 3" enthält auch
 * „magier", und in Einfügereihenfolge gewinnt sonst der kürzere, falsche Treffer.
 */
const CLASS_NAMES_BY_LENGTH: [string, string][] = Object.entries(CLASS_MAP).sort(
  (a, b) => b[0].length - a[0].length,
);

const ENGLISH_CLASS_KEYS = new Set(Object.values(CLASS_MAP));

/**
 * 2024 benennt manche Zauberlisten nach der Tradition statt nach der Klasse — der
 * Hintergrund „Kundschafter" gewährt „Magic Initiate (Primal)". Nur EXAKT gematcht, nicht
 * als Teilstring: „Divine Soul Sorcerer" darf nicht zum Kleriker werden.
 */
const TRADITION_MAP: Record<string, string> = {
  arcane: 'wizard', arkan: 'wizard',
  divine: 'cleric', göttlich: 'cleric', goettlich: 'cleric',
  primal: 'druid', urtümlich: 'druid', urtuemlich: 'druid',
};

/**
 * Nimmt deutsche Anzeigenamen UND englische Keys — letztere kommen aus Merkmals-Prosa und
 * LLM-Antworten, wo kein deutscher Name auftaucht.
 */
export function resolveClass(germanClass: string): string | null {
  const key = normName(germanClass);
  if (!key) return null;
  if (ENGLISH_CLASS_KEYS.has(key)) return key;
  if (CLASS_MAP[key]) return CLASS_MAP[key];
  if (TRADITION_MAP[key]) return TRADITION_MAP[key];
  for (const [de, en] of CLASS_NAMES_BY_LENGTH) {
    if (key.includes(de)) return en;
  }
  for (const en of ENGLISH_CLASS_KEYS) {
    if (key.includes(en)) return en;
  }
  return null;
}

/**
 * Der Name kommt oft ENGLISCH von der KI: gematcht wird gegen `name`, `name_en` und `key`,
 * Exakttreffer zuerst.
 */
export function resolveSpell(library: readonly SpellInfo[], name: string, klasseName = ''): SpellInfo | null {
  const q = normName(name);
  if (!q) return null;
  const eq = (s: SpellInfo) =>
    s.name.toLowerCase() === q || (s.name_en ?? '').toLowerCase() === q || (s.key ?? '').toLowerCase() === q;
  const exact = library.find(eq);
  if (exact) return exact;
  const hit = searchSpells(library, name.trim(), null, klasseName, 1)[0];
  // Nur akzeptieren, wenn der Treffer denselben Namen (DE oder EN) trägt (kein loser Teilstring).
  return hit && eq(hit.spell) ? hit.spell : null;
}

export interface SpellSuggestion {
  spell: SpellInfo;
  /** true = Zauber gehört zur Klasse des Charakters */
  inClass: boolean;
}

/** `levelFilter` null = alle Grade; `spellClass` ist der DEUTSCHE Klassenname. */
export function searchSpells(
  library: readonly SpellInfo[],
  query: string,
  levelFilter: number | null,
  spellClass: string,
  maxResults = 10,
): SpellSuggestion[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();
  const englishClass = spellClass ? resolveClass(spellClass) : null;

  const matches = library.filter(s => {
    if (levelFilter !== null && s.level !== levelFilter) return false;
    // EN↔DE: auch am englischen Namen matchen, damit "Moonbeam" den lokalen "Mondstrahl" findet.
    return s.name.toLowerCase().includes(q) || (s.name_en ?? '').toLowerCase().includes(q);
  });

  matches.sort((a, b) => {
    const aIn = englishClass ? a.classes.includes(englishClass) : false;
    const bIn = englishClass ? b.classes.includes(englishClass) : false;
    if (aIn !== bIn) return aIn ? -1 : 1;
    // Exakter Prefix-Treffer bevorzugen (DE- oder EN-Name)
    const aStart = a.name.toLowerCase().startsWith(q) || (a.name_en ?? '').toLowerCase().startsWith(q);
    const bStart = b.name.toLowerCase().startsWith(q) || (b.name_en ?? '').toLowerCase().startsWith(q);
    if (aStart !== bStart) return aStart ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return matches.slice(0, maxResults).map(spell => ({
    spell,
    inClass: englishClass ? spell.classes.includes(englishClass) : true,
  }));
}

export type SpellIndex = NameIndex<SpellInfo>;

export function buildSpellIndex(library: readonly SpellInfo[]): SpellIndex {
  return buildNameIndex(library, {
    key: (s) => s.key,
    names: (s) => [s.name, s.name_en],
    identity: (s) => s.path,
  });
}

export const matchSpell = matchByRef<SpellInfo>;
