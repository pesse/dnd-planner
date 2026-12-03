/**
 * Die deklarierten Merkmalswahlen eines Charakters als reaktive Sicht: welche es gibt, was
 * sie bewirken, und welche Ledger-Einträge zu keinem Wahl-Platz gehören.
 */
import type { Character } from '$lib/schemas/characterSchema';
import { buildCharacterChoices, choiceGrantChanges, openChoiceBadge, type CharacterChoice, type ChoiceFact, type ChoiceGrants, type ChoiceSlot } from '$lib/services/featurePanel/characterChoices';
import { sheetSkillProficiencies } from '$lib/domain/declaration/skillProficiency';
import { changesWouldAlter, type ApplyContext } from '$lib/services/applyChanges';
import type { CoverageBadge } from '$lib/services/declarationCoverage';
import type { LedgerRow } from '$lib/services/featurePanel/featureLedger';
import { getSpellLibrary } from '$lib/libraries/spellLibrary';
import { type SpellInfo } from '$lib/domain/spells';
import { getItemsByDir } from '$lib/libraries/itemLibrary';
import type { ToolItem } from '$lib/domain/declaration/toolProficiency';
import { classifyChange, type DiffDir } from '$lib/utils/diffHighlight';

/** `i` ist der Index in `ChoiceState.grants` — beide Listen sind index-gleich. */
export interface ChoiceRow {
  ch: CharacterChoice;
  i: number;
}

export type ChoiceGrantsView = ChoiceGrants & { wouldAlter: boolean };

export interface ChoiceState {
  readonly grants: ChoiceGrantsView[];
  readonly badge: CoverageBadge | null;
  readonly openCount: number;
  /** Wahl-Einträge ohne Platz UND ohne Merkmal am Charakter. */
  readonly orphans: LedgerRow[];
  slotsOf(key: string): ChoiceRow[];
  /** Was an diesem Merkmal schon festliegt, ohne dass es je eine Frage gab. */
  factsOf(key: string): ChoiceFact[];
  /** Antworten an einem Merkmal OHNE Wahl-Platz (KI-gedeutet, keine Optionen deklariert). */
  looseOf(key: string): LedgerRow[];
  /** Offene Wahlen unter diesen Keys — der Marker am zugeklappten Abschnitt. */
  openIn(keys: Iterable<string>): number;
  answerDiff(ch: CharacterChoice): DiffDir;
}

export function createChoiceState(o: {
  character: () => Character;
  /** Baseline des Diff-Highlightings. */
  saved: () => Character | null;
  slots: () => ChoiceSlot[];
  facts: () => ChoiceFact[];
  /** Keys aller Merkmale, die der Charakter überhaupt hat. */
  knownKeys: () => string[];
  /**
   * Der Kontext des Editors, nicht ein eigener: „✓ übernommen" ist die Aussage, dass ein
   * erneutes `apply` nichts täte — mit einem zweiten Kontext wäre sie über jeden Grant
   * falsch, dessen Ziel von einem Auflöser abhängt (`resolveWeaponName`).
   */
  ctx: () => ApplyContext;
}): ChoiceState {
  // Die Expertise-Optionen sind der LIVE-Übungsstand aus dem Draft, nicht aus dem Formular:
  // sonst bliebe die Wahl tot, solange das Bearbeiten-Formular nicht montiert ist.
  // Vor dem Laden steht die Werkzeug-Wahl als Freitext da und wird zum Picker, sobald
  // `items/tools/` da ist — dieselbe Nachreichung wie bei der Zauberbibliothek.
  let toolLib = $state<ToolItem[]>([]);
  $effect(() => { getItemsByDir('tools').then((t) => { toolLib = t; }).catch(() => {}); });

  const all = $derived(
    buildCharacterChoices(o.slots(), {
      proficient: sheetSkillProficiencies(o.character().skills).prof,
      ledger: o.character().features,
      tools: toolLib,
    }),
  );

  const byFeature = $derived.by(() => {
    const map = new Map<string, ChoiceRow[]>();
    all.forEach((ch, i) => {
      const key = ch.slot.feature.key ?? '';
      if (!key) return;
      map.set(key, [...(map.get(key) ?? []), { ch, i }]);
    });
    return map;
  });

  const factsByFeature = $derived.by(() => {
    const map = new Map<string, ChoiceFact[]>();
    for (const f of o.facts()) {
      if (!f.featureKey) continue;
      map.set(f.featureKey, [...(map.get(f.featureKey) ?? []), f]);
    }
    return map;
  });

  let spellLibrary = $state<SpellInfo[]>([]);
  $effect(() => { getSpellLibrary().then((lib) => { spellLibrary = lib; }); });

  const grants = $derived.by<ChoiceGrantsView[]>(() => {
    // Erst mit geladener Zauberbibliothek: davor wäre JEDER Options-Zauber „nicht gefunden",
    // und der Picker meldete eine Lücke, die es nicht gibt.
    if (!spellLibrary.length) return [];
    const snap = $state.snapshot(o.character()) as Character;
    const ctx = o.ctx();
    return all.map((ch) => {
      const g = choiceGrantChanges(ch, spellLibrary);
      return { ...g, wouldAlter: changesWouldAlter(snap, g.changes, ctx) };
    });
  });

  /**
   * Die Baseline der Tönung entsteht über DIESELBE Zuordnung wie die aktuellen Antworten —
   * eine nachgebaute Rangfolge liefe auseinander und meldete Änderungen, die es nicht gab.
   * Geschlüsselt am Platz selbst: beide Läufe bekommen dasselbe `o.slots()`.
   */
  const savedAnswers = $derived.by(() => {
    const saved = o.saved();
    if (!saved) return null;
    const list = buildCharacterChoices(o.slots(), {
      proficient: sheetSkillProficiencies(saved.skills).prof,
      ledger: saved.features,
      tools: toolLib,
    });
    return new Map(list.map((ch) => [ch.slot, ch.answer.join(', ')]));
  });

  const claimed = $derived(new Set(all.map((c) => c.entry).filter((i) => i >= 0)));

  // Je EINZELNER Eintrag statt zusammengefasst: ein mehrfach vergebenes Merkmal hat mehrere,
  // und jede Zeile braucht ihren Ledger-Index zum Löschen.
  const loose = $derived.by(() => {
    const map = new Map<string, LedgerRow[]>();
    o.character().features.forEach((e, i) => {
      if (!e.choice.trim() || claimed.has(i) || !e.sourceKey) return;
      map.set(e.sourceKey, [...(map.get(e.sourceKey) ?? []), { e, i }]);
    });
    return map;
  });

  // Verwaist = beides zugleich: kein Platz hat den Eintrag beansprucht UND der Key gehört zu
  // keinem Merkmal. Die erste Bedingung allein reicht nicht — eine Wahl an einem Merkmal
  // ohne `grantsChoice` hat nie einen Platz.
  const orphans = $derived.by(() => {
    const known = new Set(o.knownKeys());
    return o
      .character()
      .features.map((e, i) => ({ e, i }))
      .filter(({ e, i }) => !!e.choice.trim() && !claimed.has(i) && !known.has(e.sourceKey));
  });

  const badge = $derived(openChoiceBadge(all));
  const openCount = $derived(all.filter((c) => c.open).length);

  return {
    get grants() { return grants; },
    get badge() { return badge; },
    get openCount() { return openCount; },
    get orphans() { return orphans; },
    slotsOf: (key) => byFeature.get(key) ?? [],
    factsOf: (key) => factsByFeature.get(key) ?? [],
    looseOf: (key) => loose.get(key) ?? [],
    openIn(keys) {
      const set = new Set(keys);
      return all.filter((c) => c.open && set.has(c.slot.feature.key ?? '')).length;
    },
    answerDiff(ch) {
      return savedAnswers ? classifyChange(savedAnswers.get(ch.slot) ?? '', ch.answer.join(', ')) : 'none';
    },
  };
}
