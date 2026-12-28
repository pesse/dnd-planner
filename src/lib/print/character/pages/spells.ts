/**
 * Das Zauberblatt: oben der Vorrat (Plätze, Klassen-Ressourcen, Metamagie), darunter ein Kasten
 * je Satz Zauberwerte — Quellen mit gleichem Attribut, gleicher SG und gleichem Angriffsbonus
 * stehen zusammen. Die Kästen nehmen die ganze Breite und spalten sich innen, damit die Grade
 * beieinander bleiben.
 */
import { resourceViews } from '$lib/domain/resources/project';
import type { GroupedSpell, SpellQuotaGroup, SpellSourceGroup } from '$lib/domain/spellcasting/grouped';
import { sign } from '$lib/utils/num';
import type { CharacterPrintData } from './types';
import { block, checkbox, slotCircles, tickBoxes } from './html';
import { esc } from '../../../utils/html';
import { renderOptionPools } from './extras';
import { boxMarks, waiverNote, type BoxMarks } from './spellMarks';
import {
  asListedSpells, byLevel, mergedSpells, spellSourceGroups, type ListedSpell,
} from '$lib/domain/spellcasting/sheetSpells';

const LEVEL_LABEL = (level: number): string => (level === 0 ? 'Zaubertricks' : `Grad ${level}`);

/** Gradkopf wie auf dem Taendler-Zauberblatt: Ziffer im Wappen, Bezeichnung in der Kapsel. */
const levelHead = (badge: string, name: string, note = ''): string =>
  `<div class="spell-level-head"><span class="lvl-badge">${esc(badge)}</span>` +
  `<span class="lvl-name">${esc(name)}</span>${note}</div>`;

/**
 * Das Häkchen heißt „vorbereitet": beim Zauberbuch leer, bei der Vorbereitung gesetzt. Ein
 * voller Kasten steht nur neben frei vorbereiteten Zaubern — allein unterscheidet er nichts.
 */
function spellLine(s: ListedSpell, marks: BoxMarks, showAlways: boolean): string {
  const box = showAlways && s.always ? '<i class="cbox always"></i>' : checkbox(s.prepared);
  const note = [s.note, waiverNote(s.spell, s.riders.waivers)].filter(Boolean).join(' · ');
  return `<div class="spell">${box}<span class="sname">${esc(s.spell.label)}${marks.marksOf(s.spell)}</span>` +
    (note ? `<span class="spell-note">${esc(note)}</span>` : '') + '</div>';
}

/** Eine Zeile für eine Wahl, die noch offen ist — der einzige Platz, der beschrieben wird. */
const writeSpell = `<div class="spell">${checkbox(false)}<span class="sname write"></span></div>`;

const spellList = (spells: ListedSpell[], marks: BoxMarks, showAlways = false): string =>
  byLevel(spells).map(([level, list]) => `<div class="spell-level">
      ${levelHead(String(level), LEVEL_LABEL(level))}
      ${list.map((s) => spellLine(s, marks, showAlways)).join('')}
    </div>`).join('');

const legendLines = (marks: BoxMarks): string =>
  marks.legend.map((line) => `<div class="cast-note full">${line}</div>`).join('');

/**
 * Zwei Innenspalten erst, wenn es etwas zu verteilen gibt: eine einzelne Gradgruppe ist
 * `break-inside: avoid` und ließe die zweite Spalte des Vollbreiten-Kastens leer.
 */
const listWidth = (levels: number): string => (levels > 1 ? 'wide cols' : '');

/**
 * Leerzeilen für offene Plätze — der Bogen soll am Tisch beschreibbar bleiben. Das Wappen bleibt
 * leer: es trägt sonst den Zaubergrad, und die Anzahl darin liest sich als einer. Der Tauschtakt
 * steht hier und nur hier: er betrifft die Wahl, nicht das Wirken.
 */
const openGroup = (q: SpellQuotaGroup): string =>
  `<div class="spell-level">
     ${levelHead('', `${q.open}× offen: ${q.label}`,
       q.swapNote ? `<span class="lvl-note">${esc(q.swapNote)}</span>` : '')}
     ${writeSpell.repeat(q.open)}
   </div>`;

const castVal = (label: string, value: string): string =>
  `<span class="cast-val"><span class="cast-lbl">${esc(label)}</span>${value}</span>`;

/**
 * Attribut, SG und Bonus als eine Zeile statt als Kastenreihe: als Kästen wiederholt eine Figur
 * mit fünf Quellen dasselbe Tripel fünfmal. Ohne eigene Werte erbt die Quelle sie — dann nichts.
 */
function castHead(source: SpellSourceGroup): string {
  const vals = [
    source.abilityDe ? castVal('Zauberattribut', esc(source.abilityDe)) : '',
    source.saveDC === null ? '' : castVal('Rettungswurf-SG', String(source.saveDC)),
    source.attackBonus === null ? '' : castVal('Angriffsbonus', sign(source.attackBonus)),
  ].join('');
  return vals ? `<div class="cast-head full">${vals}</div>` : '';
}

export function renderSpellSource(d: CharacterPrintData, groupId: string): string {
  const group = spellSourceGroups(d.grouped.sources).find((g) => g.id === groupId);
  if (!group) return '';
  const quotas = group.sources.flatMap((s) => s.quotas);
  const ritual = quotas.some((q) => q.cast.some((o) => o.kind === 'ritual'));
  const head = castHead(group.sources[0]) +
    (ritual ? '<div class="cast-note full">Ritualwirken: mit <b>R</b> markierte Zauber gehen auch ' +
      'ohne Zauberplatz (Wirkzeit +10 Minuten)</div>' : '');
  const open = quotas.filter((q) => q.open > 0).map(openGroup).join('');

  const spells = mergedSpells(quotas);
  const showAlways = spells.some((s) => s.always) && quotas.some((q) => q.tier === 'prepared' && !q.fixed);
  const marks = boxMarks(spells, d.grouped.blocks, showAlways);
  const groups = byLevel(spells).length + quotas.filter((q) => q.open > 0).length;
  return block(group.label, head + legendLines(marks) + spellList(spells, marks, showAlways) + open,
    { cls: `sp-list ${listWidth(groups)}`, hint: group.hint });
}

/**
 * Ein Kasten je Vorrat: Plätze zerfallen in Kreisreihen je Grad, Zähler und Punkte stehen als
 * eine Kästchenreihe unter dem Kastentitel.
 */
function resourcesBox(d: CharacterPrintData): string {
  return resourceViews(d.resources)
    .map((view) => {
      const cells = view.cells
        .map(({ label, count }) =>
          label
            ? `<div class="sp-slot"><span class="sp-slot-lbl">${esc(label)}</span>${slotCircles(count)}</div>`
            : `<div class="sp-slot">${tickBoxes(count)}<span class="pick-help">max. ${count}</span></div>`,
        )
        .join('');
      return block(view.label, `<div class="sp-slots">${cells}</div>`, { cls: 'sp-tight', hint: view.hint });
    })
    .join('');
}

/** Die skalierenden Klassenspalten daneben: Rauschschaden, Hinterhältiger Angriff, Kampfkunst. */
function valuesBox(d: CharacterPrintData): string {
  const tracks = d.values.flatMap((cls) => cls.tracks);
  if (!tracks.length) return '';
  const body = tracks.map((t) => `<div class="sp-points">
      <span class="sp-slot-lbl">${esc(t.label)}</span>
      <span class="res-value">${esc(t.text)}</span>
    </div>`).join('');
  const classes = [...new Set(d.values.map((cls) => cls.className))];
  return block('Werte', body, { cls: 'sp-tight', hint: classes.length === 1 ? classes[0] : '' });
}

/**
 * Der Kopf des Zauberblatts: alles, was vor dem Wirken gezählt wird — Plätze, Klassen-Vorräte,
 * Options-Pools — in einer Reihe, damit die Zauberlisten darunter ungestört stehen. Plätze und
 * Vorräte sind Kreisreihen und schmal; die Pools tragen Namen samt Regeltext und den Rest.
 */
export function renderSpellTop(d: CharacterPrintData): string {
  const boxes = resourcesBox(d) + valuesBox(d) + renderOptionPools(d, 'sp-grow');
  return boxes ? `<div class="sp-top">${boxes}</div>` : '';
}

/**
 * `manual.extra` führt Altbestand, der nach einer Migration zusätzlich in einem Kontingent
 * steht — wer schon oben in seiner Quelle steht, kommt hier nicht ein zweites Mal.
 */
function unplacedSpells(d: CharacterPrintData): GroupedSpell[] {
  const placed = new Set(d.grouped.sources.flatMap((s) => s.quotas).flatMap((q) => q.spells).map((s) => s.key));
  return d.grouped.extra.filter((s) => !placed.has(s.key));
}

export function renderExtraSpells(d: CharacterPrintData): string {
  const spells = unplacedSpells(d);
  if (!spells.length) return '';
  // Ohne Quelle gibt es keine gerechneten Werte — der Kasten bleibt eine reine Liste.
  const rows = asListedSpells(spells);
  const marks = boxMarks(rows, [], false);
  return block('Weitere Zauber', legendLines(marks) + spellList(rows, marks),
    { cls: `sp-list ${listWidth(byLevel(rows).length)}`, hint: 'keiner Quelle zugeordnet' });
}
