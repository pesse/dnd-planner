/**
 * Karte und Druckbogen zeigen dieselben Werte: beide werden gerendert, und jeder Wert des
 * gemeinsamen Bogens (`characterSheetValues`) muss in beiden Texten stehen.
 *
 *   npm run test -- sheetParity
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import CharacterSheetView from '../../src/lib/components/character/CharacterSheetView.svelte';
import { NO_COMBAT_TIPS } from '../../src/lib/services/characterSheetTips';
import { characterSheetValues, type CharacterSheetValues } from '../../src/lib/services/characterSheetValues';
import { identityLines, personalProse, personalRows, proficiencyLists } from '../../src/lib/services/characterSheetTexts';
import { ABILITY_KEYS } from '../../src/lib/schemas/abilities';
import type { Character } from '../../src/lib/schemas/characterSchema';
import type { RulesContext } from '../../src/lib/domain/rulesContext';
import { auraLinesDe } from '../../src/lib/domain/derived/auras';
import { buildSpellIndex } from '../../src/lib/domain/spells';
import { masteryLabel } from '../../src/lib/domain/core/itemLabels';
import { loadRulesContext } from '../../src/lib/libraries/loadRulesContext';
import { loadCharacterPrintData } from '../../src/lib/print/character/data';
import { buildCharacterSheetHtml } from '../../src/lib/print/character/document';
import { sheetSections } from '../../src/lib/print/character/sections';
import { sign, withSign } from '../../src/lib/utils/num';
import { testCharacter } from '../support/testCharacter';

let rules: RulesContext;
beforeAll(async () => { rules = await loadRulesContext(); });

/** Der sichtbare Text; Leerraum fällt ganz weg, weil jede Ansicht anders umbricht. */
const textOf = (html: string): string => html
  .replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]*>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, '');

const cardText = (c: Character, sheet: CharacterSheetValues): string => {
  const { body } = render(CharacterSheetView, { props: {
    sheet, itemIndex: rules.items, spellIndex: buildSpellIndex(rules.spells), tips: NO_COMBAT_TIPS,
    hpTipHtml: '', acTipHtml: '', portraitUrl: '', companionImageUrl: '', figureUrl: '', onPlay: () => {},
  } });
  return textOf(body);
};

const printText = async (c: Character): Promise<string> => {
  const data = await loadCharacterPrintData({ character: c, rules });
  return textOf(buildCharacterSheetHtml(data, Object.fromEntries(sheetSections(data).map((s) => [s.id, true]))));
};

/** Was auf beiden Bögen wörtlich stehen muss. */
function shownValues(s: CharacterSheetValues): string[] {
  const c = s.character;
  return [
    c.name, c.ac, s.speed, c.hpMax, c.passivePerception, withSign(c.initiative),
    ...[identityLines, proficiencyLists, personalRows, personalProse].flatMap((lines) => lines(c).flat()),
    ...ABILITY_KEYS.map((k) => String(s.abilities[k].score)),
    ...s.skills.map((k) => k.label),
    ...s.acForms.map((f) => `${f.value} ${f.whenDe}`),
    ...s.acSituational.map((a) => a.line),
    ...s.attacks.flatMap((a) => [a.name, withSign(a.bonus), a.damage, a.type, a.range, a.note, a.mastery ? masteryLabel(a.mastery) : '', a.count ? `${a.count.count}×` : '']),
    ...s.masteries.flatMap((m) => [m.name, m.mastery ? masteryLabel(m.mastery) : '']),
    ...s.auras.flatMap((a) => [a.nameDe, ...auraLinesDe(a)]),
    ...s.defenses.map((d) => d.textDe),
    ...s.movement.flatMap((m) => [`${m.labelDe} ${m.valueDe}`, m.whenDe]),
    ...s.items.flatMap((i) => [i.name, i.weight]),
    ...s.grouped.sources.flatMap((src) => src.quotas.flatMap((q) => q.spells.map((sp) => sp.label))),
    ...(s.looseSpells ? [s.looseSpells.title, ...s.looseSpells.spells.map((l) => l.spell.label)] : []),
    ...s.resources.map((r) => r.labelDe),
    ...s.classValues.flatMap((v) => v.tracks.flatMap((t) => [t.label, t.text])),
    ...s.pools.map((p) => p.titleDe),
  ].map((v) => v.replace(/\s+/g, '')).filter(Boolean);
}

/** Wert und Übungsgrad hängen am Namen, sonst träfe „+2" irgendwo auf dem Blatt. */
const skillLines = (s: CharacterSheetValues): string[] => s.skills.map((k) => `${sign(k.value)}${k.label}`.replace(/\s+/g, ''));

const names = readdirSync('tests/fixtures/characters').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`tests/fixtures/characters/${f}`, 'utf-8')).name as string);

describe('Karte und Druckbogen', () => {
  it.each(names)('%s: jeder Wert steht auf beiden', async (name) => {
    const c = testCharacter(name);
    const sheet = characterSheetValues(c, rules);
    const card = cardText(c, sheet);
    const print = await printText(c);
    const values = shownValues(sheet);

    expect(values.filter((v) => !card.includes(v)), 'fehlt auf der Karte').toEqual([]);
    expect(values.filter((v) => !print.includes(v)), 'fehlt im Druck').toEqual([]);
    expect(skillLines(sheet).filter((v) => !print.replace(/([+−-]\d+)V/g, '$1').includes(v)), 'Fertigkeitswert im Druck').toEqual([]);
  });

  it('übersetzt eindeutige Gegenstände und lässt mehrdeutige Namen stehen', () => {
    const c = testCharacter('Prüfling Mondkreis');
    const names = characterSheetValues(c, rules).items.map((i) => i.name);

    expect(names).toContain('Dolch');
    // Warhammer heißen der Kriegshammer des SRD und eine Homebrew-Variante.
    expect(names).toContain('Warhammer');
  });
});
