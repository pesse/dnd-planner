/**
 * Die Kennzeichen einer Zauberzeile und ihre Legende im Kastenkopf: Konzentration, Wirkzeit,
 * Ritual, gesperrte Zustände (Tiergestalt, Kampfrausch) und wegfallende Komponenten.
 */
import type { CastingState, ComponentWaiver } from '$lib/schemas/casting';
import type { BlockedState } from '$lib/domain/spellcasting/resolve';
import type { GroupedSpell } from '$lib/domain/spellcasting/grouped';
import {
  COMPONENT_LETTER, STATE_DE, stateMarking, waivedComponents, type SpellRiders, type StateMarking,
} from '$lib/domain/spellcasting/sheetSpells';
import { esc } from '../../../utils/html';

const STATE_MARK: Record<CastingState, string> = { 'wild-shape': 'T', rage: 'KR' };

/** „ohne V, S" */
export function waiverNote(s: GroupedSpell, waivers: ComponentWaiver[]): string {
  const notes = waivedComponents(s, waivers).map(({ whenDe, components }) =>
    `${whenDe ? `${whenDe} ` : ''}ohne ${components.map((c) => COMPONENT_LETTER[c]).join(', ')}`);
  return [...new Set(notes)].join(' · ');
}

function markingNote(m: StateMarking): string {
  const mark = `<b>${STATE_MARK[m.state]}</b>`;
  const which = {
    none: 'kein Zaubern',
    all: 'alle Zauber dieses Kastens wirkbar',
    marked: m.inverted ? `alle Zauber außer mit <s>${mark}</s> markierten` : `nur mit ${mark} markierte Zauber`,
  }[m.scope];
  return `${STATE_DE[m.state]}: ${which}, ${m.concentrationDe}`;
}

export interface BoxMarks {
  /** Die Zeichen hinter dem Zaubernamen, schon als HTML. */
  marksOf: (s: GroupedSpell) => string;
  /** Zeilen für den Kastenkopf. */
  legend: string[];
}

const markSpan = (text: string, title: string, struck = false): string =>
  `<span class="spell-mark" title="${esc(title)}">${struck ? `<s>${text}</s>` : text}</span>`;

export function boxMarks(
  spells: { spell: GroupedSpell; riders: SpellRiders }[],
  blocks: BlockedState[],
  alwaysWithChosen: boolean,
): BoxMarks {
  const states = blocks.map((b) => stateMarking(b, spells));
  const has = (pred: (s: GroupedSpell) => boolean) => spells.some(({ spell }) => pred(spell));

  const marksOf = (s: GroupedSpell): string =>
    [
      s.concentration ? markSpan('K', 'Konzentration') : '',
      s.castTime === 'bonus' ? markSpan('B', 'Bonusaktion') : '',
      s.castTime === 'reaction' ? markSpan('Re', 'Reaktion') : '',
      s.ritual ? markSpan('R', 'Ritual') : '',
      ...states
        .filter((m) => m.marked.has(s.key))
        .map((m) => markSpan(STATE_MARK[m.state], STATE_DE[m.state], m.inverted)),
    ].join('');

  const keys = [
    has((s) => s.concentration) ? '<b>K</b> Konzentration' : '',
    has((s) => s.castTime === 'bonus') ? '<b>B</b> Bonusaktion (pro Zug nur ein Zauberplatz)' : '',
    has((s) => s.castTime === 'reaction') ? '<b>Re</b> Reaktion' : '',
    alwaysWithChosen ? '<i class="cbox always"></i> immer vorbereitet, zählt nicht gegen die Vorbereitung' : '',
  ].filter(Boolean);
  return { marksOf, legend: [...(keys.length ? [keys.join(' · ')] : []), ...states.map(markingNote)] };
}
