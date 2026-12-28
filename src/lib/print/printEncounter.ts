import type { Encounter, Monster } from '../schemas/types';
import { monsterSizeLabel, monsterTypeLabel, monsterAlignmentLabel } from '../schemas/types';
import { renderMarkdown, renderMarkdownInline } from '../utils/markdown';
import { PAPER_CSS, RULE_TEXT_PRINT_CSS } from './printCss';
import { mod } from '../schemas/abilities';
import { ABILITY_ABBR_DE, ABILITY_KEYS } from '../schemas/abilities';
import {
  actionGroups, actionTitle, attackLine, attacksWithoutProse, conditionLine, crLabel, damageLine, languagesLine,
  savesLine, sensesLine, skillsLine, speedLine,
} from '../services/monsterFormat';
import { sign } from '../utils/num';
import { printArtHtml, PRINT_ART_CSS } from './printArt';
import { monsterArtUrl } from '../libraries/libraryArt';

export interface PrintMonster { monster: Monster | null; count: number; notes: string; slug: string; }

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderStatBlock(pm: PrintMonster): string {
  if (!pm.monster) return `<div class="missing">${esc(pm.slug)} — nicht gefunden</div>`;
  const m = pm.monster;

  const statsHtml = ABILITY_KEYS.map((key) =>
    `<div class="sb-stat"><div class="stat-lbl">${ABILITY_ABBR_DE[key]}</div><div class="stat-val">${m.ability_scores[key]} (${sign(mod(m.ability_scores[key]))})</div></div>`,
  ).join('');

  const prop = (label: string, value: string) =>
    `<div class="sb-prop"><span class="lbl">${label}</span> ${esc(value)}</div>`;

  const props: string[] = [];
  const saves = savesLine(m);
  const skills = skillsLine(m);
  if (saves) props.push(prop('Rettungswürfe', saves));
  if (skills) props.push(prop('Fertigkeiten', skills));
  if (m.damage_vulnerabilities.length) props.push(prop('Schadensanfälligkeiten', damageLine(m.damage_vulnerabilities)));
  if (m.damage_resistances.length) props.push(prop('Schadensresistenzen', damageLine(m.damage_resistances)));
  if (m.damage_immunities.length || m.defenses_desc)
    props.push(prop('Schadensimmunitäten', damageLine(m.damage_immunities, m.defenses_desc)));
  if (m.condition_immunities.length) props.push(prop('Zustandsimmunitäten', conditionLine(m.condition_immunities)));
  props.push(prop('Sinne', sensesLine(m)));
  props.push(prop('Sprachen', languagesLine(m)));
  if (pm.notes)
    props.push(`<hr class="thin"><div class="sb-prop notes"><span class="lbl">DM-Notizen</span> <span class="md md-inline">${renderMarkdownInline(pm.notes)}</span></div>`);

  // Beschreibungen als Inline-Markdown — der Text läuft in derselben Zeile wie
  // der Aktionsname weiter, ein Block-Element würde sie umbrechen.
  const entry = (name: string, desc: string, extra = '') =>
    `<div class="sb-action"><span class="action-name">${esc(name)}.</span> <span class="md md-inline">${renderMarkdownInline(desc)}</span>${extra}</div>`;

  const traits = m.traits.map((t) => entry(t.name, t.desc)).join('');
  const groups = actionGroups(m)
    .map((group) => {
      const rows = group.actions
        .map((a) =>
          entry(
            actionTitle(a),
            a.desc,
            attacksWithoutProse(a).map((at) => `<div class="sb-attack">${esc(at.name)}: ${esc(attackLine(at))}</div>`).join(''),
          ),
        )
        .join('');
      return `<div class="section-title">${group.label}</div><hr class="thin">${rows}`;
    })
    .join('');

  const hpBoxes = Array.from({ length: pm.count }, (_, i) =>
    `<div class="track-box-wrap"><span class="track-num">${pm.count > 1 ? `#${i + 1}` : ''}</span><div class="track-box"></div></div>`
  ).join('');

  return `<div class="stat-block">
  <div class="sb-head">
    ${printArtHtml(monsterArtUrl(m))}
    <div class="sb-title">
      <div class="sb-name-row">
        <span class="sb-name">${pm.count > 1 ? `${pm.count}× ` : ''}${esc(m.name)}</span>
        <span class="sb-cr">HG ${crLabel(m.challenge_rating)} (${m.xp} EP)</span>
      </div>
      <div class="sb-type">${esc(monsterSizeLabel(m.size))}, ${esc(monsterTypeLabel(m.type))}, ${esc(monsterAlignmentLabel(m.alignment))}</div>
    </div>
  </div>
  <hr class="orange">
  <div class="sb-prop"><span class="lbl">Rüstungsklasse</span> ${m.armor_class}${m.armor_detail ? ` (${esc(m.armor_detail)})` : ''}</div>
  <div class="sb-prop"><span class="lbl">Trefferpunkte</span> ${m.hit_points}${m.hit_dice ? ` (${esc(m.hit_dice)})` : ''}</div>
  <div class="sb-prop"><span class="lbl">Bewegungsrate</span> ${esc(speedLine(m.speed))}</div>
  <hr class="orange">
  <div class="sb-stats">${statsHtml}</div>
  <hr class="orange">
  ${props.join('')}
  ${traits ? `<hr class="orange">${traits}` : ''}
  ${groups}
  <hr class="orange">
  <div class="track-row">
    <div class="track-group">
      <span class="track-lbl">Initiative</span>
      <div class="track-box"></div>
    </div>
    <div class="track-group track-hp">
      <span class="track-lbl">TP (${m.hit_points})</span>
      <div class="track-boxes">${hpBoxes}</div>
    </div>
  </div>
</div>`;
}

const DIFF_COLOR: Record<string, string> = {
  leicht: '#2d6a2d', mittel: '#7a5c00', schwer: '#8c3a00', 'tödlich': '#8c1a00',
};
const STATUS_LABEL: Record<string, string> = {
  planned: 'Geplant', done: 'Gespielt', skipped: 'Übersprungen',
};

export function buildPrintHtmlMarkdown(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
${PAPER_CSS}@page { margin: 2cm; }
* { box-sizing: border-box; }
body { font-family: 'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif; color: #1a1008; background: white; font-size: 11pt; line-height: 1.7; margin: 0; }
h1 { font-size: 20pt; font-variant: small-caps; color: #5c1a00; border-bottom: 3px solid #8c6a1a; padding-bottom: 0.3rem; margin-bottom: 0.8rem; }
h2 { font-size: 14pt; font-variant: small-caps; color: #5c1a00; border-bottom: 1px solid #8c6a1a88; margin-top: 1.5rem; margin-bottom: 0.4rem; }
h3 { font-size: 12pt; color: #3a2000; margin-top: 1.2rem; margin-bottom: 0.3rem; }
h4, h5, h6 { color: #3a2000; margin-top: 1rem; margin-bottom: 0.2rem; }
p { margin: 0 0 0.8rem; }
ul, ol { padding-left: 1.5rem; margin: 0 0 0.8rem; }
li { margin-bottom: 0.2rem; }
strong { color: #5c1a00; }
em { color: #3a2000; }
code { font-family: 'Courier New',monospace; background: #f5edd8; padding: 0.1em 0.35em; border-radius: 2px; font-size: 9.5pt; }
pre { background: #f5edd8; border: 1px solid #8c6a1a66; border-radius: 4px; padding: 0.8rem 1rem; white-space: pre-wrap; font-size: 9pt; margin: 0 0 0.8rem; }
pre code { background: none; padding: 0; }
blockquote { border-left: 3px solid #8c6a1a; margin: 0 0 0.8rem; padding: 0.3rem 0 0.3rem 1rem; color: #3a2000; font-style: italic; }
hr { border: none; border-top: 2px solid #8c6a1a; margin: 1.2rem 0; }
table { border-collapse: collapse; width: 100%; margin-bottom: 0.8rem; font-size: 10pt; }
th { background: #f0e0b8; color: #5c1a00; font-weight: 700; border: 1px solid #8c6a1a88; padding: 0.3rem 0.6rem; text-align: left; }
td { border: 1px solid #8c6a1a55; padding: 0.25rem 0.6rem; vertical-align: top; }
.part + .part { break-before: page; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function buildPrintHtml(draft: Encounter, printMonsters: PrintMonster[]): string {
  const monsterRows = draft.monsters.filter(m => m.slug).map(m =>
    `<tr><td class="mon-count">${m.count}×</td><td class="mon-slug">${esc(m.slug)}</td><td class="mon-notes md">${renderMarkdownInline(m.notes)}</td></tr>`
  ).join('');

  const statBlocks = printMonsters.map(renderStatBlock).join('');

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>${esc(draft.name)}</title>
<style>
${PAPER_CSS}@page { margin: 1.5cm; }
* { box-sizing: border-box; }
body { font-family: 'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif; color: #1a1008; background: white; font-size: 10pt; line-height: 1.5; margin: 0; }
.header { border-bottom: 3px solid #8c6a1a; padding-bottom: 0.4rem; margin-bottom: 0.6rem; display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; }
h1 { font-size: 18pt; font-variant: small-caps; color: #5c1a00; margin: 0; }
.badges { display: flex; gap: 0.8rem; font-size: 9pt; font-weight: 600; color: #3a2000; align-items: center; flex-wrap: wrap; }
.diff { color: ${DIFF_COLOR[draft.difficulty] ?? '#3a2000'}; }
.lbl { font-weight: 700; color: #5c1a00; }
.meta { font-size: 9pt; margin-bottom: 0.4rem; }
.section-title { font-size: 11pt; font-weight: 700; font-variant: small-caps; color: #5c1a00; border-bottom: 1px solid #8c6a1a88; margin-top: 0.8rem; margin-bottom: 0.3rem; padding-bottom: 0.1rem; }
.text { margin-bottom: 0.3rem; }
.read-aloud { background: #f5edd8; border-left: 4px solid #8c6a1a; border-radius: 3px; padding: 0.5rem 0.8rem; margin: 0.6rem 0; }
.read-aloud-label { font-size: 8pt; font-weight: 700; color: #5c1a00; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.25rem; }
.read-aloud-text { font-style: italic; line-height: 1.7; color: #2a1800; }
.monster-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
.mon-count { width: 2rem; font-weight: 700; color: #5c1a00; vertical-align: top; padding: 0.15rem 0.3rem 0.15rem 0; }
.mon-slug { width: 10rem; font-weight: 600; vertical-align: top; padding: 0.15rem 0.5rem 0.15rem 0; }
.mon-notes { color: #3a2000; font-style: italic; vertical-align: top; padding: 0.15rem 0; }
.statblocks-title { font-size: 13pt; font-weight: 700; font-variant: small-caps; color: #5c1a00; border-top: 3px solid #8c6a1a; margin-top: 1.2rem; padding-top: 0.5rem; margin-bottom: 0.8rem; }
.statblocks { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; align-items: start; }
.stat-block { --c: #8a2012; background: #fdf1dc; border: 2px solid #8c6a1a; border-radius: 4px; padding: 0.6rem 0.75rem; font-size: 8.5pt; break-inside: avoid; }
.sb-head { display: flex; align-items: center; gap: 2mm; }
.sb-head .print-art { width: 10mm; height: 10mm; flex-shrink: 0; }
.sb-title { flex: 1; min-width: 0; }
.sb-name-row { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; }
.sb-name { font-size: 11pt; font-weight: 700; color: #5c1a00; font-variant: small-caps; }
.sb-cr { font-size: 8pt; color: #5c1a00; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
.sb-type { font-style: italic; font-size: 8pt; color: #3a2000; margin-bottom: 0.15rem; }
hr { border: none; margin: 0.25rem 0; }
hr.orange { border-top: 2px solid #8c6a1a; }
hr.thin { border-top: 1px solid #8c6a1a66; }
.sb-prop { margin: 0.08rem 0; line-height: 1.4; }
.sb-prop.notes { font-style: italic; color: #3a2000; }
.sb-stats { display: grid; grid-template-columns: repeat(6,1fr); text-align: center; gap: 0.1rem; margin: 0.2rem 0; }
.sb-stat { display: flex; flex-direction: column; }
.stat-lbl { font-size: 7pt; font-weight: 700; color: #5c1a00; text-transform: uppercase; }
.stat-val { font-size: 8pt; }
.section-title { font-size: 9pt; font-variant: small-caps; font-weight: 700; color: #5c1a00; margin-top: 0.3rem; margin-bottom: 0.05rem; }
.sb-action { margin: 0.2rem 0; line-height: 1.4; }
.action-name { font-weight: 700; font-style: italic; }
.sb-attack { padding-left: 0.8rem; font-size: 8pt; }
.missing { font-style: italic; color: #888; }
.track-row { display: flex; gap: 0.6rem; align-items: flex-start; margin-top: 0.3rem; flex-wrap: wrap; }
.track-group { display: flex; align-items: center; gap: 0.3rem; }
.track-hp { flex: 1; }
.track-lbl { font-size: 7.5pt; font-weight: 700; color: #5c1a00; white-space: nowrap; }
.track-boxes { display: flex; flex-wrap: wrap; gap: 0.2rem; }
.track-box-wrap { display: flex; align-items: center; gap: 0.15rem; }
.track-num { font-size: 6.5pt; color: #8c6a1a; }
.track-box { width: 2cm; height: 0.55cm; border: 1.5px solid #8c6a1a; border-radius: 2px; background: white; }
${PRINT_ART_CSS}
${RULE_TEXT_PRINT_CSS}
</style>
</head>
<body>
<div class="header">
  <h1>${esc(draft.name)}</h1>
  <div class="badges">
    <span class="diff">${draft.difficulty.toUpperCase()}</span>
    <span>${draft.xp_total} XP</span>
    <span>${draft.party_size}× Lvl ${draft.party_level}</span>
    <span>${STATUS_LABEL[draft.status ?? 'planned'] ?? ''}</span>
  </div>
</div>
${draft.location ? `<div class="meta"><span class="lbl">Ort</span> ${esc(draft.location)}</div>` : ''}
${draft.description ? `<div class="section-title">Beschreibung</div><div class="text md">${renderMarkdown(draft.description)}</div>` : ''}
${draft.read_aloud ? `<div class="read-aloud"><div class="read-aloud-label">📖 Vorlesetext</div><div class="read-aloud-text md">${renderMarkdown(draft.read_aloud)}</div></div>` : ''}
<div class="section-title">Monster</div>
<table class="monster-table">${monsterRows}</table>
${draft.loot ? `<div class="section-title">Beute</div><div class="text md">${renderMarkdown(draft.loot)}</div>` : ''}
${draft.notes ? `<div class="section-title">Notizen</div><div class="text md">${renderMarkdown(draft.notes)}</div>` : ''}
${printMonsters.length ? `<div class="statblocks-title">Stat Blocks</div><div class="statblocks">${statBlocks}</div>` : ''}
</body>
</html>`;
}
