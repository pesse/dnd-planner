/**
 * Die Blöcke neben dem festen Übersichtsblatt: Waffenbeherrschung, Auren, Options-Pools, Ausrüstung
 * samt Geldmitteln. Für die ersten beiden hat der Taendler-Bogen keinen Platz, die Ausrüstung
 * führt er auf seinem zweiten Blatt.
 */
import { masteryLabel, masteryRuleDe } from '$lib/domain/core/itemLabels';
import { formatTotalWeight } from '$lib/utils/inventoryWeight';
import { poolPickLines } from '$lib/domain/declaration/optionPool';
import { auraLinesDe } from '$lib/domain/derived/auras';
import { defenseWhenDe } from '$lib/domain/derived/defenses';
import { ftToM } from '$lib/utils/units';
import type { CharacterPrintData } from './types';
import { block, field, table, tickBoxes, writeLines } from './html';
import { esc, escLines } from '../../../utils/html';

export function renderMasteries(d: CharacterPrintData): string {
  // Eine gespeicherte Wahl zählt auch ohne Kontingent: Homebrew liefert keine Angebotszahl.
  if (!d.masteries.length && d.masteryAllowance <= 0) return '';
  const lines = d.masteries.map(({ name, mastery: m }) =>
    `<div class="pick"><span class="pick-name">${esc(name)}</span>` +
    (m ? ` <span class="pick-help">— ${esc(masteryLabel(m))}: ${esc(masteryRuleDe(m))}</span>` : '') +
    '</div>').join('');
  const open = Math.max(0, d.masteryAllowance - d.masteries.length);
  const rest = open ? `<div class="res-label">Offen</div>${writeLines(open)}` : '';
  return block('Waffenbeherrschung', lines + rest, { hint: `max. ${d.masteryAllowance}` });
}

export function renderAuras(d: CharacterPrintData): string {
  const lines = d.auras.map((a) =>
    `<div class="pick"><span class="pick-name">${esc(a.nameDe)}${a.radiusFeet ? ` · ${esc(ftToM(a.radiusFeet))}` : ''}</span>` +
    ` <span class="pick-help">— ${esc(auraLinesDe(a).join('; '))}</span></div>`).join('');
  return lines ? block('Auren', lines, { hint: 'du und Verbündete darin' }) : '';
}

export function renderMovement(d: CharacterPrintData): string {
  const lines = d.movement.map((l) => {
    const sources = l.sourcesDe.join(', ');
    return `<div class="pick"><span class="pick-name">${esc(`${l.labelDe} ${l.valueDe}`)}</span>` +
      ` <span class="pick-help">— ${esc(l.whenDe ? `${l.whenDe} (${sources})` : sources)}</span></div>`;
  }).join('');
  return lines ? block('Bewegung & Sinne', lines) : '';
}

export function renderDefenses(d: CharacterPrintData): string {
  const lines = d.defenses.map(({ labelDe, effect, textDe }) => {
    const when = defenseWhenDe(effect);
    return `<div class="pick"><span class="pick-name">${esc(textDe)}</span>` +
      ` <span class="pick-help">— ${esc(when ? `${when} (${labelDe})` : labelDe)}</span></div>`;
  }).join('');
  return lines ? block('Resistenzen & Immunitäten', lines) : '';
}

export function renderOptionPools(d: CharacterPrintData, cls = ''): string {
  return d.pools.map((offer) => {
    const { lines, open } = poolPickLines(d.character.optionPicks ?? [], offer);
    const body = lines.map((l) => `<div class="pick"><span class="pick-name">${esc(l.labelDe)}</span>` +
      (l.helpDe ? `<div class="pick-help">${esc(l.helpDe)}</div>` : '') + '</div>').join('');
    const rest = open ? `<div class="res-label">Offen</div>${writeLines(open)}` : '';
    // Eine einzelne Wahl ließe die zweite Spalte leer.
    const wide = lines.length + (open ? 1 : 0) > 1 ? ' cols' : '';
    return block(offer.titleDe, body + rest, { cls: cls + wide, hint: `max. ${offer.allowance}` });
  }).join('');
}

/** Drei Tabellen nebeneinander wie beim Taendler: eine über die ganze Breite ist ein Drittel
 *  Namensspalte und zwei Drittel Luft, und sie schiebt sich als Ganzes aufs nächste Blatt. */
const INVENTORY_COLUMNS = 3;

/** Am Tisch kommt Ausrüstung dazu — je Spalte vier Zeilen zum Nachtragen. */
const INVENTORY_WRITE_ROWS = 4;

const INVENTORY_HEADERS = ['Gegenstand', 'Anz.', 'Gew.'];
const WRITE_ROW = ['<span class="wcell"></span>', '', ''];

/**
 * Drei gleich lange Spalten: die kürzeste bekommt die Leerzeilen der längsten dazu, damit die
 * Schreibfläche eine Fläche ist und keine Treppe.
 */
const inventoryTables = (items: CharacterPrintData['items']): string => {
  const perColumn = Math.ceil(items.length / INVENTORY_COLUMNS);
  const rowCount = perColumn + INVENTORY_WRITE_ROWS;
  return Array.from({ length: INVENTORY_COLUMNS }, (_, i) => {
    const rows = items.slice(i * perColumn, (i + 1) * perColumn).map((item) => [
      esc(item.name),
      `<span class="num">${esc(item.count)}</span>`,
      `<span class="num">${esc(item.weight)}</span>`,
    ]);
    while (rows.length < rowCount) rows.push(WRITE_ROW);
    return table(INVENTORY_HEADERS, rows, 'inv');
  }).join('');
};

export function renderInventory(d: CharacterPrintData): string {
  const notes = d.character.inventoryNotes?.trim();
  const total = formatTotalWeight(d.character.inventory ?? []);
  // Kein Notizfeld: die Leerzeilen der Tabelle sind die Fläche. Eine gepflegte Notiz steht
  // trotzdem darunter, sonst fiele sie beim Drucken weg.
  const body = `<div class="inv-cols">${inventoryTables(d.items)}</div>` +
    (notes ? `<div class="prose inv-notes">${escLines(notes)}</div>` : '');
  return block('Ausrüstung & Geldmittel', `<div class="inv-wrap">${body}</div>${currencyColumn(d)}`,
    { cls: 'wide long inv', hint: total ? `Gesamtlast ${total} kg` : '' });
}

const CURRENCY_ROWS: [string, keyof CharacterPrintData['character']['currency']][] = [
  ['KM', 'km'], ['SM', 'sm'], ['EM', 'em'], ['GM', 'gm'], ['PM', 'pm'],
];

/** Alle fünf Sorten: der Stand ändert sich am Tisch dauernd, die leere Kapsel ist Schreibfläche. */
export const currencyFields = (d: CharacterPrintData): string =>
  CURRENCY_ROWS.map(([label, key]) =>
    field(label, esc(d.character.currency[key] ?? ''), 'small')).join('');

/** Die Münzen stehen am rechten Rand der Ausrüstung, nicht in einem zweiten Kasten. */
const currencyColumn = (d: CharacterPrintData): string =>
  `<div class="inv-money"><span class="o-plbl">Geldmittel</span>${currencyFields(d)}</div>`;
