/**
 * Das Zauberblatt: oben der Vorrat (Plätze, Klassen-Ressourcen, Metamagie), darunter ein Kasten
 * je Satz Zauberwerte — Quellen mit gleichem Attribut, gleicher SG und gleichem Angriffsbonus
 * stehen zusammen. Die Kästen nehmen die ganze Breite und spalten sich innen, damit die Grade
 * beieinander bleiben.
 */
import { resourceViews } from '$lib/services/resources/project';
import type { CastOption } from '$lib/schemas/casting';
import type { GroupedSpell, SpellQuotaGroup, SpellSourceGroup } from '$lib/services/spellcasting/grouped';
import { sign } from '$lib/utils/num';
import type { CharacterPrintData } from '../types';
import { block, checkbox, slotCircles, tickBoxes } from '../html';
import { esc } from '../../../utils/html';
import { renderOptionPools } from './extras';
import { addRiders, boxMarks, noRiders, waiverNote, type BoxMarks, type SpellRiders } from './spellMarks';

const LEVEL_LABEL = (level: number): string => (level === 0 ? 'Zaubertricks' : `Grad ${level}`);

/** Gradkopf wie auf dem Taendler-Zauberblatt: Ziffer im Wappen, Bezeichnung in der Kapsel. */
const levelHead = (badge: string, name: string, note = ''): string =>
  `<div class="spell-level-head"><span class="lvl-badge">${esc(badge)}</span>` +
  `<span class="lvl-name">${esc(name)}</span>${note}</div>`;

/** Ein Zauber, wie er auf dem Bogen steht: einmal, mit dem Hinweis seines Kontingents. */
interface SheetSpell {
  spell: GroupedSpell;
  note: string;
  /** Aus einem `prepared`-Kontingent — das Häkchen ist gesetzt, nicht am Tisch zu setzen. */
  prepared: boolean;
  /** Aus einem festen `prepared`-Kontingent — zählt nicht gegen die Vorbereitung. */
  always: boolean;
  riders: SpellRiders;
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

export function spellSourceGroups(d: CharacterPrintData): SheetSpellGroup[] {
  const groups: SheetSpellGroup[] = [];
  const byValues = new Map<string, SheetSpellGroup>();
  for (const source of d.grouped.sources) {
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
 * vorbereitet, Zaubermeisterschaft) — gedruckt wird er einmal, und zwar mit dem Hinweis, der
 * etwas sagt.
 */
function mergedSpells(quotas: SpellQuotaGroup[]): SheetSpell[] {
  const feeders = poolFeeders(quotas);
  const byKey = new Map<string, SheetSpell>();
  for (const q of quotas) {
    for (const s of q.spells) {
      // Aus welchem Kontingent er stammt, bleibt bewusst weg: am Tisch ändert allein der
      // Wirkweg etwas, und der steht im Kastenkopf oder hier.
      const note = castNoteFor(q, s, feeders);
      const prepared = q.tier === 'prepared';
      const always = prepared && q.fixed;
      let seen = byKey.get(s.key);
      if (!seen) {
        seen = { spell: s, note, prepared, always, riders: noRiders() };
        byKey.set(s.key, seen);
      } else {
        if (!seen.note) seen.note = note;
        seen.prepared ||= prepared;
        seen.always ||= always;
      }
      addRiders(seen.riders, q, s);
    }
  }
  return [...byKey.values()];
}

const asSheetSpells = (spells: GroupedSpell[]): SheetSpell[] =>
  spells.map((spell) => ({ spell, note: '', prepared: false, always: false, riders: noRiders() }));

function byLevel(spells: SheetSpell[]): [number, SheetSpell[]][] {
  const map = new Map<number, SheetSpell[]>();
  for (const s of [...spells].sort((a, b) => a.spell.label.localeCompare(b.spell.label, 'de'))) {
    const bucket = map.get(s.spell.level);
    if (bucket) bucket.push(s);
    else map.set(s.spell.level, [s]);
  }
  return [...map].sort((a, b) => a[0] - b[0]);
}

/**
 * Das Häkchen heißt „vorbereitet": beim Zauberbuch leer, bei der Vorbereitung gesetzt. Ein
 * voller Kasten steht nur neben frei vorbereiteten Zaubern — allein unterscheidet er nichts.
 */
function spellLine(s: SheetSpell, marks: BoxMarks, showAlways: boolean): string {
  const box = showAlways && s.always ? '<i class="cbox always"></i>' : checkbox(s.prepared);
  const note = [s.note, waiverNote(s.spell, s.riders.waivers)].filter(Boolean).join(' · ');
  return `<div class="spell">${box}<span class="sname">${esc(s.spell.label)}${marks.marksOf(s.spell)}</span>` +
    (note ? `<span class="spell-note">${esc(note)}</span>` : '') + '</div>';
}

/** Eine Zeile für eine Wahl, die noch offen ist — der einzige Platz, der beschrieben wird. */
const writeSpell = `<div class="spell">${checkbox(false)}<span class="sname write"></span></div>`;

const spellList = (spells: SheetSpell[], marks: BoxMarks, showAlways = false): string =>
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
  const group = spellSourceGroups(d).find((g) => g.id === groupId);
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
  const rows = asSheetSpells(spells);
  const marks = boxMarks(rows, [], false);
  return block('Weitere Zauber', legendLines(marks) + spellList(rows, marks),
    { cls: `sp-list ${listWidth(byLevel(rows).length)}`, hint: 'keiner Quelle zugeordnet' });
}
