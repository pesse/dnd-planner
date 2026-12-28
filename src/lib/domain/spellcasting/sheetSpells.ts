/**
 * Die Zauberliste eines Bogens, für Druck und Karte: Quellen mit gleichen Werten zusammen,
 * jeder Zauber einmal, nach Graden geordnet, samt gesperrten Zuständen und wegfallenden Komponenten.
 */
import type { CastingState, CastOption, ComponentWaiver } from '$lib/schemas/casting';
import type { GroupedSpell, SpellQuotaGroup, SpellSourceGroup } from './grouped';
import type { BlockedState } from './resolve';

export const STATE_DE: Record<CastingState, string> = { 'wild-shape': 'Tiergestalt', rage: 'Kampfrausch' };
export const COMPONENT_LETTER = { verbal: 'V', somatic: 'S', material: 'M' } as const;

/** Was eine Zeile aus ihren Kontingenten mitbringt; gesammelt über alle, die sie führen. */
export interface SpellRiders {
  castableIn: Set<CastingState>;
  waivers: ComponentWaiver[];
}

const noRiders = (): SpellRiders => ({ castableIn: new Set(), waivers: [] });

function addRiders(riders: SpellRiders, q: SpellQuotaGroup, s: GroupedSpell): void {
  const castable = q.castableIn;
  if (castable && !(castable.exceptCostlyMaterial && s.costlyMaterial)) riders.castableIn.add(castable.state);
  riders.waivers.push(...q.waivers);
}

export type SpellComponent = keyof typeof COMPONENT_LETTER;

/** Nur Komponenten, die der Zauber hat; teures Material bleibt, wo die Regel es sagt. */
export function waivedComponents(s: GroupedSpell, waivers: ComponentWaiver[]): { whenDe: string; components: SpellComponent[] }[] {
  return waivers.flatMap((w) => {
    if (w.schools.length && !w.schools.some((school) => school === s.school)) return [];
    const components = w.omit
      .filter((c) => !(c === 'material' && w.keepCostlyMaterial && s.costlyMaterial))
      .filter((c) => s.components.includes(COMPONENT_LETTER[c]));
    return components.length ? [{ whenDe: w.whenDe.trim(), components }] : [];
  });
}

/** Ein gesperrter Zustand im Kasten: welche Zeilen ein Zeichen tragen, und was es heißt. */
export interface StateMarking {
  state: CastingState;
  scope: 'none' | 'all' | 'marked';
  /** true = das Zeichen markiert die Ausnahmen, die NICHT gehen. */
  inverted: boolean;
  marked: Set<string>;
  concentrationDe: string;
}

/**
 * Markiert wird die Minderheit: beim Mondzirkel die wenigen Zirkelzauber, beim Erzdruiden die
 * wenigen Zauber mit teurem Material — ein Zeichen an jeder Zeile sagte nichts mehr.
 */
export function stateMarking(block: BlockedState, spells: readonly { spell: GroupedSpell; riders: SpellRiders }[]): StateMarking {
  const keysWhere = (castable: boolean) =>
    spells.filter((s) => s.riders.castableIn.has(block.state) === castable).map((s) => s.spell.key);
  const castable = keysWhere(true);
  const blocked = keysWhere(false);
  const inverted = castable.length > blocked.length;
  const scope = !castable.length ? 'none' : !blocked.length ? 'all' : 'marked';
  return {
    state: block.state,
    scope,
    inverted: scope === 'marked' && inverted,
    marked: new Set(scope === 'marked' ? (inverted ? blocked : castable) : []),
    concentrationDe: block.concentration === 'kept' ? 'Konzentration bleibt' : 'Konzentration endet',
  };
}

/** Ein Zauber, wie er auf dem Bogen steht: einmal, mit dem Hinweis seines Kontingents. */
export interface ListedSpell {
  spell: GroupedSpell;
  note: string;
  /** Aus einem `prepared`-Kontingent — das Häkchen ist gesetzt, nicht am Tisch zu setzen. */
  prepared: boolean;
  /** Aus einem festen `prepared`-Kontingent — zählt nicht gegen die Vorbereitung. */
  always: boolean;
  riders: SpellRiders;
  quotas: SpellQuotaGroup[];
}

/**
 * Der Normalweg bekommt keinen Hinweis: die Zauberplätze stehen als eigener Kasten, die
 * Ritualfähigkeit hängt am Zauber statt am Kontingent, und Zaubertricks gehen ohnehin beliebig
 * oft. `requiresPrepared: false` hängt dagegen am Kontingent — es ist das Privileg eines
 * Merkmals (Ritual-Adept), und ohne den Hinweis stünde es auf dem gedruckten Bogen nirgends.
 * Ein Kontingent ganz ohne Wirkweg schweigt nur, wenn ein anderes daraus schöpft (das
 * Zauberbuch) — sonst ist „nicht wirkbar" die Nachricht.
 */
const isOrdinaryCast = (
  cast: CastOption[], q: SpellQuotaGroup, level: number, feeders: Set<string>,
): boolean =>
  cast.length === 0
    ? feeders.has(`${q.sourceId}::${q.quotaId}`)
    : cast.every(
        (o) =>
          o.kind === 'slots' ||
          (o.kind === 'ritual' && o.requiresPrepared) ||
          (o.kind === 'at-will' && level === 0),
      );

/**
 * Quellen mit gleichem Attribut, gleicher SG und gleichem Angriffsbonus. Mechanisch sind sie
 * dasselbe Zauberwirken — nur die Herkunft unterscheidet sie, und die steht im Kopfhinweis.
 */
export interface SheetSpellGroup {
  /** Die erste Quelle der Gruppe; ihre Id trägt die Sektion. */
  id: string;
  label: string;
  hint: string;
  sources: SpellSourceGroup[];
}

export function spellSourceGroups(sources: readonly SpellSourceGroup[]): SheetSpellGroup[] {
  const groups: SheetSpellGroup[] = [];
  const byValues = new Map<string, SheetSpellGroup>();
  for (const source of sources) {
    const key = `${source.abilityDe}|${source.saveDC}|${source.attackBonus}`;
    const hit = byValues.get(key);
    if (hit) hit.sources.push(source);
    else {
      const group = { id: source.id, label: source.label, hint: '', sources: [source] };
      byValues.set(key, group);
      groups.push(group);
    }
  }
  return groups.map((g) => ({
    ...g,
    // Der Kastentitel ist schon das Label der ersten Quelle; doppelte Herkunft sagt nichts dazu.
    hint: [...new Set([g.sources[0].featureDe, ...g.sources.slice(1).map((s) => s.label)])]
      .filter((part) => part && part !== g.label).join(' · '),
  }));
}

/** Kontingente, aus denen ein anderes seinen Pool zieht — ihre Auswahl steht schon in dessen Liste. */
function poolFeeders(quotas: SpellQuotaGroup[]): Set<string> {
  const ids = new Set(quotas.map((q) => `${q.sourceId}::${q.quotaId}`));
  return new Set(
    quotas
      .flatMap((q) => q.from?.quotas ?? [])
      .map((ref) => `${ref.sourceId}::${ref.quotaId}`)
      .filter((id) => ids.has(id)),
  );
}

/**
 * Der Hinweis des Kontingents, soweit er DIESEM Zauber gilt: ein Ritual-Wirkweg zählt nur für
 * Zauber mit Ritual-Merkmal — sonst trüge im Zauberbuch eines Ritual-Adepten jeder Zauber „als
 * Ritual, auch unvorbereitet". Bleibt kein Wirkweg übrig, schweigt die Zeile.
 */
function castNoteFor(q: SpellQuotaGroup, s: GroupedSpell, feeders: Set<string>): string {
  const cast = q.cast.filter((o) => o.kind !== 'ritual' || s.ritual);
  if (!cast.length && q.cast.length) return '';
  return isOrdinaryCast(cast, q, s.level, feeders) ? '' : q.castNote;
}

/**
 * Alle Kontingente einer Gruppe in EINE Liste. Derselbe Zauber steht in mehreren (Zauberbuch,
 * vorbereitet, Zaubermeisterschaft) — gezeigt wird er einmal, und zwar mit dem Hinweis, der
 * etwas sagt.
 */
export function mergedSpells(quotas: SpellQuotaGroup[]): ListedSpell[] {
  const feeders = poolFeeders(quotas);
  const byKey = new Map<string, ListedSpell>();
  for (const q of quotas) {
    for (const s of q.spells) {
      // Aus welchem Kontingent er stammt, bleibt bewusst weg: am Tisch ändert allein der
      // Wirkweg etwas, und der steht im Kastenkopf oder hier.
      const note = castNoteFor(q, s, feeders);
      const prepared = q.tier === 'prepared';
      const always = prepared && q.fixed;
      let seen = byKey.get(s.key);
      if (!seen) {
        seen = { spell: s, note, prepared, always, riders: noRiders(), quotas: [] };
        byKey.set(s.key, seen);
      } else {
        if (!seen.note) seen.note = note;
        seen.prepared ||= prepared;
        seen.always ||= always;
      }
      seen.quotas.push(q);
      addRiders(seen.riders, q, s);
    }
  }
  return [...byKey.values()];
}

export const asListedSpells = (spells: GroupedSpell[]): ListedSpell[] =>
  spells.map((spell) => ({ spell, note: '', prepared: false, always: false, riders: noRiders(), quotas: [] }));

export function byLevel(spells: ListedSpell[]): [number, ListedSpell[]][] {
  const map = new Map<number, ListedSpell[]>();
  for (const s of [...spells].sort((a, b) => a.spell.label.localeCompare(b.spell.label, 'de'))) {
    const bucket = map.get(s.spell.level);
    if (bucket) bucket.push(s);
    else map.set(s.spell.level, [s]);
  }
  return [...map].sort((a, b) => a[0] - b[0]);
}
