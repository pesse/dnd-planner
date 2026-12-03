/**
 * Das Übersichtsblatt — ein festes Raster, kein Kastenkatalog: Attributssäule links,
 * Fertigkeiten daneben, Trefferpunkte mit Rettungswürfen und die Angriffe rechts.
 * Aufteilung und Formensprache sind die des Taendler-Bogens, die sich am Tisch bewährt hat:
 * Schild für die Rüstungsklasse, Ovale für die Attributswerte. Leer steht ein Kasten nur,
 * wenn am Tisch in ihn hineingeschrieben wird — Trefferpunkte, Inspiration, Todesretter,
 * Angriffe, Notizen und die Werte, die Rüstung und Zustände laufend ändern.
 */
import { ABILITY_ABBR_DE, ABILITY_KEYS, ABILITY_LABEL } from '$lib/schemas/abilities';
import { SKILL_DEFS } from '$lib/schemas/skills';
import { PROFICIENCY_FLAGS, proficiencyLabel } from '$lib/domain/proficiencies';
import { formatClassLevel, formatSpecies } from '$lib/schemas/classLevelText';
import { sign } from '$lib/utils/num';
import { linkLabels } from '$lib/utils/text';
import { effectiveProficiencyBonus } from '$lib/domain/core/classProgression';
import { attackFootnoteHtml, attackOriginIcon, attackOriginLegend } from '$lib/services/attackOrigin';
import type { AttackFootnote } from '$lib/domain/derived/attackEffects';
import type { PrintAttack } from './types';
import type { CharacterPrintData } from './types';
import { chainCircles } from './html';
import { esc } from '../../../utils/html';
import { renderAuras, renderDefenses, renderMasteries, renderMovement } from './extras';
import { spillPage } from './overviewSpill';

/** Ein Kasten mit der Beschriftung auf der oberen Rahmenlinie, wie die Blöcke. */
const frame = (caption: string, body: string, cls = ''): string =>
  `<div class="tf ${cls}">${body}<span class="tcap">${esc(caption)}</span></div>`;

/** Übungsgrad als Ring: leer, gefüllt, gefüllt mit Ring = Expertise. */
const profMark = (prof: boolean, exp: boolean): string =>
  `<i class="pm${exp ? ' exp' : prof ? ' on' : ''}"></i>`;

/** Wert im Kreis, Beschriftung daneben: die liegenden Kapseln über den Rettungswürfen. */
const pill = (label: string, value: string, cls = ''): string =>
  `<div class="o-pill ${cls}"><span class="o-pill-val">${value}</span>` +
  `<span class="o-pill-lbl">${esc(label)}</span></div>`;

/**
 * Rüstungsklasse und Bewegungsrate im Kopfband. Sie stehen auch leer — im Spiel ändern sie
 * sich (Rüstung, Zauber, Zustände), und dann wird der Kasten beschrieben.
 */
const vitalDiscs = (d: CharacterPrintData): string => {
  const c = d.character;
  const forms = [...d.acForms.map((f) => `${f.value} ${f.whenDe}`), ...d.acSituational]
    .map((t) => `<span class="o-disc-alt">${esc(t)}</span>`).join('');
  // Der Schild beschriftet sich selbst durch seine Form.
  const shield = `<div class="o-disc o-shield" title="Rüstungsklasse"><span class="o-disc-val">${esc(c.ac)}</span>${forms}</div>`;
  const speed = `<div class="o-disc"><span class="o-disc-val">${esc(c.speed)}</span><span class="tcap">Bewegungsrate</span></div>`;
  return `<div class="o-discs">${shield}${speed}</div>`;
};

const identity = (d: CharacterPrintData): string => {
  const c = d.character;
  const ident = (label: string, value: string): string =>
    value.trim()
      ? `<div class="o-id"><span class="o-id-val">${value}</span>` +
        `<span class="tcap left">${esc(label)}</span></div>`
      : '';

  // Die Beschriftung gehört in die Namensspalte, nicht in den Kasten: sonst liegt sie unter
  // dem Porträt.
  const name = (d.portraitUrl ? `<img class="o-portrait" src="${esc(d.portraitUrl)}" alt="">` : '') +
    `<div class="o-namecol"><span class="o-name">${esc(c.name)}</span>` +
    `<span class="tcap left">Charaktername</span></div>`;

  const ids = ident('Klassen & Stufen', esc(c.classLevel || formatClassLevel(c.classes ?? []))) +
    ident('Spieler*in', esc(c.playerName)) +
    ident('Hintergrund', esc(c.background)) +
    ident('Volk', esc(c.race || formatSpecies(c.species))) +
    ident('Erfahrungspunkte', esc(c.xp));

  return `<header class="o-head${ids ? '' : ' o-head-solo'}">
    <div class="tf o-namebox">${name}</div>
    ${vitalDiscs(d)}
    ${ids ? `<div class="tf o-idbox">${ids}</div>` : ''}
  </header>`;
};

const abilityStrip = (d: CharacterPrintData): string => {
  const c = d.character;
  const boxes = ABILITY_KEYS.map((k) => `<div class="tf o-attr">
      <span class="tcap o-attr-name">${esc(ABILITY_LABEL[k])}</span>
      <span class="o-attr-mod">${sign(c.mods[k])}</span>
      <span class="o-attr-score">${d.scores[k]}</span>
    </div>`).join('');
  return `<div class="o-attrs">${boxes}</div>`;
};

const lines = (rows: string): string => `<div class="o-lines">${rows}</div>`;

const savesBox = (d: CharacterPrintData): string => {
  const c = d.character;
  const rows = ABILITY_KEYS.map((k) => {
    return `<div class="o-line">${profMark(c.saveProfs[k], false)}` +
      `<span class="o-val">${sign(d.saves[k].total)}</span>` +
      `<span class="o-lbl">${esc(ABILITY_LABEL[k])}</span></div>`;
  }).join('');
  return frame('Rettungswürfe', lines(rows) + saveNotes(d));
};

const saveNotes = (d: CharacterPrintData): string =>
  d.saveNotes.map((n) =>
    `<div class="o-savenote"><b>${n.abilities.length ? esc(n.abilities.map((k) => ABILITY_ABBR_DE[k]).join(', ')) : 'Alle'}</b> ` +
    `${esc(linkLabels(n.text))}</div>`).join('');

const skillsBox = (d: CharacterPrintData): string => {
  const c = d.character;
  const rows = SKILL_DEFS.map((def) => {
    const row = c.skills[def.key];
    return `<div class="o-line">${profMark(!!row?.prof, !!row?.exp)}` +
      `<span class="o-val">${sign(row?.value ?? 0)}${d.skillAdvantage.includes(def.key) ? ' V' : ''}</span>` +
      `<span class="o-lbl">${esc(def.label)} <em>(${esc(ABILITY_ABBR_DE[def.attr])})</em></span></div>`;
  }).join('');
  const notes = d.skillNotes.map((n) =>
    `<div class="o-savenote"><b>${n.scopeDe ? esc(n.scopeDe) : 'Alle'}</b> ${esc(n.text)}</div>`).join('');
  return frame('Fertigkeiten', lines(rows) + notes, 'o-skills');
};

const headPills = (d: CharacterPrintData): string => {
  const c = d.character;
  const alles = c.alleskoenner
    ? `<div class="o-alles">${profMark(true, false)}Alleskönner</div>`
    : '';
  // Die Initiative steht als Kapsel, nicht im Kopfband: dort nimmt sie dem Namen die Breite.
  return pill('Inspiration', c.heroicInspiration ? '✦' : '') + pill('Übungsbonus', sign(effectiveProficiencyBonus(c))) +
    pill('Initiative', esc(c.initiative) + (d.initiativeAdvantage ? ' V' : '')) + alles;
};

/** Eine Aufzählung als Text; ohne Inhalt fällt die Zeile weg, statt leer zu stehen. */
const listLine = (label: string, values: string[]): string => {
  const text = values.map((v) => v.trim()).filter(Boolean).join(', ');
  return text
    ? `<div class="o-plist"><span class="o-plbl">${esc(label)}</span>${esc(text)}</div>`
    : '';
};

/**
 * Die Übungen in der Form, die das Schema schon hat: `flag` wird ein Ring, `list` und `prose`
 * stehen als Text darunter. Ohne Trennung nach Rüstung und Waffen gehen die sechs Ringe in
 * zwei Reihen à drei auf.
 */
const proficienciesBox = (d: CharacterPrintData): string => {
  const c = d.character;
  const radios = PROFICIENCY_FLAGS
    .map((f) => `<span class="o-radio">${profMark(!!c.proficiencies[f.field], false)}` +
      `${esc(proficiencyLabel(f.def))}</span>`).join('');

  return frame('Übung und Sprachen', `
    <div class="o-radios">${radios}</div>
    ${listLine('Sonstige Waffen',
      [...c.proficiencies.individualWeapons, c.proficiencies.otherWeapons])}
    ${listLine('Sprachen', c.languages ?? [])}
    ${listLine('Werkzeuge & andere', c.tools ?? [])}`);
};

/** Kleine Zeile im Kopf eines Kastens: „Trefferpunkte Maximum 27" über der Abstreichfläche. */
const capline = (label: string, value: string): string =>
  value.trim()
    ? `<div class="o-capline"><span class="o-plbl">${esc(label)}</span>` +
      `<span class="o-capval">${value}</span></div>`
    : '';

/**
 * Die Trefferpunkte und was am selben Wurf hängt: Rettungswürfe und Todesretter stehen
 * daneben, nicht in der Fertigkeitenspalte — die Abstreichflächen brauchen die Breite nicht,
 * die sie über die ganze Bahn hätten.
 */
const vitalsBox = (d: CharacterPrintData): string => {
  const c = d.character;
  // Der gespeicherte Stand wird mitgedruckt (wie bei den Zauberplätzen), die Fläche bleibt
  // trotzdem: am Tisch ändert sich genau dieser Wert dauernd.
  const write = (value: string): string =>
    `<span class="o-write">${value ? `<span class="o-write-val">${esc(value)}</span>` : ''}</span>`;

  const hp = frame('Aktuelle Trefferpunkte',
      capline('Trefferpunkte Maximum', esc(c.hpMax)) + write(c.hpCurrent), 'o-hp o-hp-cur') +
    frame('Temporäre Trefferpunkte', write(c.hpTemp), 'o-hp o-hp-tmp') +
    frame('Trefferwürfel',
      (c.hitDice.trim() ? `<div class="o-dice">${esc(c.hitDice)}</div>` : '') + write(''),
      'o-hp o-hp-dice');

  const death = frame(`Rettungswürfe gegen Tod${d.deathSaveAdvantage ? ' · Vorteil' : ''}`,
    `<div class="o-death"><span class="o-plbl">Erfolge</span>${chainCircles(3)}</div>` +
    `<div class="o-death"><span class="o-plbl">Fehlschläge</span>${chainCircles(3)}</div>`, 'o-deathbox');

  return `<div class="o-vitals">
    <div class="o-hpcol">${hp}</div>
    <div class="o-savecol">${savesBox(d)}${death}</div>
  </div>`;
};

/** Der Rechner liefert die Zahl ohne Vorzeichen — auf dem Bogen ist sie ein Wurfbonus. */
const withSign = (bonus: string): string => (/^\d/.test(bonus) ? `+${bonus}` : bonus);

/** Mehr, als der Kasten je fasst — `.o-atkfill` schneidet ab, was unter den Rand reicht. */
const WRITE_ROWS = 40;

const attacksBox = (d: CharacterPrintData): string => {
  const cell = (v: string, cls = ''): string => `<td class="${cls}">${v}</td>`;
  const name = (a: PrintAttack): string => (a.origin ? attackOriginIcon(a.origin) : '') +
    esc(a.name) + (a.note ? `<span class="anote">${esc(a.note)}</span>` : '');
  const noteRow = (n: AttackFootnote, cls = 'atk-note'): string =>
    `<tr class="${cls}"><td colspan="5"><span class="anote">${attackFootnoteHtml(n)}</span></td></tr>`;
  const rowClass = (a: PrintAttack): string => {
    const cls = [a.note && 'has-note', a.effects.length && 'has-effects'].filter(Boolean).join(' ');
    return cls ? ` class="${cls}"` : '';
  };
  // Was nur diese Waffe kann, steht als eigene Zeile darunter — in der Namensspalte bräche es um.
  const rows = d.attacks.flatMap((a) => [`<tr${rowClass(a)}>${cell(name(a))}` +
    `${cell(esc(a.range), 'num')}${cell(esc(withSign(a.bonus)), 'num')}` +
    `${cell(esc(a.damage), 'num')}${cell(esc(a.type))}</tr>`, ...a.effects.map((n) => noteRow(n, 'atk-effect'))]);
  rows.push(...d.attackNotes.map((n) => noteRow(n)));
  const legend = attackOriginLegend([
    ...d.attacks.flatMap((a) => [a.origin, ...a.effects.map((n) => n.origin)]),
    ...d.attackNotes.map((n) => n.origin),
  ]);
  const writeRow = `<tr>${cell('<span class="wcell"></span>')}${'<td></td>'.repeat(4)}</tr>`;
  const writeRows = Array.from({ length: WRITE_ROWS }, () => writeRow).join('');

  const head = ['Angriff', 'Reichweite', 'Bonus', 'Schaden', 'Schadentyp']
    .map((h, i) => `<th class="${i > 0 && i < 4 ? 'num' : ''}">${esc(h)}</th>`).join('');
  return frame('Waffen & Angriffszauber',
    `<table class="o-atk"><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>` +
    `<div class="o-atkfill"><table class="o-atk o-atkwrite"><tbody>${writeRows}</tbody></table></div>` +
    (legend ? `<span class="tlegend">${legend}</span>` : ''), 'o-atkbox');
};

export function renderOverview(d: CharacterPrintData): string {
  const pp = d.character.passivePerception.trim();
  const passive = pp ? pill('Passive Wahrnehmung (10 + Wahrnehmung)', esc(pp)) : '';

  return `<section class="sheet">
    ${identity(d)}
    ${abilityStrip(d)}
    <div class="o-mid">${headPills(d)}
      <div class="o-panel">${skillsBox(d)}</div>
    </div>
    <div class="o-extra">${passive}${proficienciesBox(d)}${renderMasteries(d)}${renderMovement(d)}${renderDefenses(d)}${renderAuras(d)}
      ${frame('Notizen', '<div class="o-ruled"></div>', 'o-notes')}
    </div>
    <div class="o-main">
      ${vitalsBox(d)}
      ${attacksBox(d)}
    </div>
  </section>${spillPage(d.character.name)}`;
}
