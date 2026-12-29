import { describe, expect, it } from 'vitest';
import { playerMarkdown } from '../../src/lib/services/sharing/visibleMarkdown';
import { buildJournal, buildPlayerBundle, isForCharacters } from '../../src/lib/services/sharing/playerBundle';
import { characterCard } from '../../src/lib/services/sharing/characterCard';
import { npcSchema } from '../../src/lib/schemas/npc';
import { handoutSchema } from '../../src/lib/schemas/handout';
import { placeSchema } from '../../src/lib/schemas/place';
import { threadSchema } from '../../src/lib/schemas/thread';
import { replaceFrontmatterCharacters, replaceFrontmatterVisibility, parseFrontmatter } from '../../src/lib/utils/frontmatter';
import { testCharacter } from '../support/testCharacter';

describe('playerMarkdown', () => {
  it('gibt aus einer SL-Datei nur die markierten Abschnitte samt Unterabschnitten heraus', () => {
    const md = '# Akt 1\n\nGeheimer Plan.\n\n## Ankunft {spieler}\n\nIhr erreicht das Dorf.\n\n### Der Markt\n\nBunt.\n\n## Der Wirt\n\nEr lügt.';
    expect(playerMarkdown(md)).toBe('## Ankunft\n\nIhr erreicht das Dorf.\n\n### Der Markt\n\nBunt.');
  });

  it('liefert null, wenn eine SL-Datei nichts freigibt', () => {
    expect(playerMarkdown('# Akt\n\nNur für die SL.')).toBeNull();
  });

  it('gibt eine freigegebene Datei ohne ihre SL-Abschnitte heraus', () => {
    const md = '---\nvisibility: players\n---\n# Silberhafen\n\nEine Hafenstadt.\n\n## Der Tempel {sl}\n\nDer Kult sitzt hier.\n\n### Krypta\n\nAuch geheim.\n\n## Hafen\n\nMit Leuchtturm.';
    const out = playerMarkdown(md)!;
    expect(out).toContain('Eine Hafenstadt.');
    expect(out).toContain('## Hafen\n\nMit Leuchtturm.');
    expect(out).not.toMatch(/Kult|Krypta|Tempel|\{/);
  });

  it('lässt einen SL-Unterabschnitt in einem Spieler-Abschnitt weg', () => {
    const md = '## Dorf {spieler}\n\nOffen.\n\n### Geheimgang {sl}\n\nVersteckt.\n\n### Brunnen\n\nNass.';
    expect(playerMarkdown(md)).toBe('## Dorf\n\nOffen.\n\n### Brunnen\n\nNass.');
  });

  it('hält Rauten in Codeblöcken nicht für Überschriften', () => {
    const md = '## Zauber {spieler}\n\n```\n# kein Titel {sl}\n```\n\nEnde.';
    expect(playerMarkdown(md)).toContain('Ende.');
  });
});

describe('Frontmatter', () => {
  it('behält die Freigabe, wenn die Charakterliste ersetzt wird', () => {
    const shared = replaceFrontmatterVisibility('# Session\n', 'players');
    const next = replaceFrontmatterCharacters(shared, ['abc']);
    expect(parseFrontmatter(next).frontmatter).toEqual({ characters: ['abc'], visibility: 'players' });
  });

  it('entfernt den Block, wenn nichts mehr darin steht', () => {
    const shared = replaceFrontmatterVisibility('# Welt\n', 'players');
    expect(replaceFrontmatterVisibility(shared, 'gm')).toBe('# Welt\n');
  });
});

describe('buildPlayerBundle', () => {
  const npc = (name: string, visibility: 'gm' | 'players') =>
    npcSchema.parse({ name, role: 'Wirt', appearance: 'rundlich', secret: 'Schmuggler', motivation: 'Gold', visibility });

  it('enthält nur Freigegebenes und von NPCs nur Name, Rolle, Status und Aussehen', () => {
    const bundle = buildPlayerBundle({
      campaignName: 'Test',
      documents: [
        { kind: 'act', title: 'Akt 1', markdown: 'Nur SL' },
        { kind: 'world', title: 'Ort', markdown: '---\nvisibility: players\n---\nOffen' },
      ],
      npcs: [npc('Mira', 'players'), npc('Kael', 'gm')],
      handouts: [
        { handout: handoutSchema.parse({ name: 'Brief', visibility: 'players' }), image: { mime: 'image/png', data: 'AA==' } },
        { handout: handoutSchema.parse({ name: 'Plan' }) },
      ],
      chronicle: { entries: [] },
      places: [],
      threads: [],
      contributions: { chroniclers: [], decisions: [] },
      knockouts: [],
      knockoutsApplied: [],
      sessions: [],
    }, '2026-12-17T00:00:00.000Z');

    expect(bundle.documents.map((d) => d.title)).toEqual(['Ort']);
    expect(bundle.npcs).toEqual([{ name: 'Mira', role: 'Wirt', status: 'lebendig', appearance: 'rundlich', facts: [] }]);
    expect(JSON.stringify(bundle)).not.toMatch(/Schmuggler|Gold|Kael|Plan|Nur SL/);
    expect(bundle.handouts.map((h) => h.name)).toEqual(['Brief']);
  });

  it('führt im Journal nur Freigegebenes: Einträge, ihre Orte, bekannte Fäden und Erzähltes', () => {
    const entry = (id: string, text: string, shared: boolean, links: string[] = [], audience: string[] = []) => ({ id, session: 's1', at: `2026-12-0${id}T00:00:00Z`, text, links, shared, audience, kind: 'event' as const, author: '', editedBy: '', image: `${id}.jpg` });
    const bundle = buildPlayerBundle({
      campaignName: 'Test',
      documents: [],
      npcs: [npcSchema.parse({ name: 'Kael', visibility: 'players', knowledge: [{ id: 'a', text: 'Drei Nächte', told: true }, { id: 'b', text: 'Der Schlüssel', told: false }] })],
      handouts: [],
      images: { '1.jpg': { mime: 'image/jpeg', data: 'GEHEIM' }, '2.jpg': { mime: 'image/jpeg', data: 'AA==' } },
      chronicle: { entries: [entry('2', 'Ihr betretet die Halle.', true, ['places/halle.json']), entry('1', 'Geheimer Verrat', false, ['places/gruft.json'])] },
      places: [
        { ref: 'places/halle.json', place: placeSchema.parse({ name: 'Halle', key: 'R1', readAloud: 'Moos.', notes: 'Falle!' }) },
        { ref: 'places/gruft.json', place: placeSchema.parse({ name: 'Gruft' }) },
      ],
      threads: [threadSchema.parse({ name: 'Ritual', deadline: 'Vollmond', visibility: 'players', text: 'Kael lügt' }), threadSchema.parse({ name: 'Verrat' })],
      contributions: { chroniclers: [], decisions: [] },
      knockouts: [],
      knockoutsApplied: [],
      sessions: [{ name: 's1', title: 'Die Halle' }, { name: 's9', title: 'Der Verrat des Königs' }],
    }, '2026-12-17T00:00:00.000Z');

    expect(bundle.journal).toEqual({
      entries: [{ id: '2', session: 's1', at: '2026-12-02T00:00:00Z', text: 'Ihr betretet die Halle.', audience: [], kind: 'event', author: '', image: { mime: 'image/jpeg', data: 'AA==' } }],
      places: [{ name: 'Halle', readAloud: 'Moos.', audience: [] }],
      threads: [{ name: 'Ritual', status: 'offen', deadline: 'Vollmond', audience: [] }],
      sessions: [{ name: 's1', title: 'Die Halle' }],
    });
    expect(bundle.npcs[0].facts).toEqual(['Drei Nächte']);
    expect(JSON.stringify(bundle)).not.toMatch(/Verrat|Gruft|Falle|R1|lügt|Schlüssel|GEHEIM/);
  });

  it('gibt Einträge für einzelne Charaktere mit Zielgruppe weiter, auch an ihre Orte', () => {
    const at = (d: string) => `2026-12-0${d}T00:00:00Z`;
    const own = { kind: 'event' as const, author: '', editedBy: '', image: '' };
    const journal = buildJournal({
      knockouts: [],
      sessions: [],
      chronicle: { entries: [
        { id: '1', session: '', at: at('1'), text: 'Traum', links: ['places/turm.json'], shared: true, audience: ['silvy'], ...own },
        { id: '2', session: '', at: at('2'), text: 'Alle sehen den Hafen', links: ['places/hafen.json'], shared: true, audience: [], ...own },
        { id: '3', session: '', at: at('3'), text: 'Brenna auch', links: ['places/hafen.json'], shared: true, audience: ['brenna'], ...own },
      ] },
      places: [
        { ref: 'places/turm.json', place: placeSchema.parse({ name: 'Turm' }) },
        { ref: 'places/hafen.json', place: placeSchema.parse({ name: 'Hafen' }) },
      ],
      threads: [threadSchema.parse({ name: 'Fluch', visibility: 'players', audience: ['silvy'] })],
    });
    expect(journal.entries.map((e) => e.audience)).toEqual([['silvy'], [], ['brenna']]);
    expect(journal.places).toEqual([{ name: 'Turm', readAloud: '', audience: ['silvy'] }, { name: 'Hafen', readAloud: '', audience: [] }]);
    expect(journal.threads[0].audience).toEqual(['silvy']);
    expect(isForCharacters(['silvy'], ['brenna'])).toBe(false);
    expect(isForCharacters(['silvy'], ['silvy', 'nox'])).toBe(true);
    expect(isForCharacters([], [])).toBe(true);
  });

  it('gibt NPCs und Handouts ohne Freigabe nicht heraus', () => {
    expect(npcSchema.parse({ name: 'X' }).visibility).toBe('gm');
    expect(handoutSchema.parse({ name: 'X' }).visibility).toBe('gm');
  });
});

describe('characterCard', () => {
  it('zeigt Klassen und Stufe, aber keine Werte', () => {
    const card = characterCard(testCharacter('Prüfling Multiklasse'));
    expect(card.classes.map((c) => `${c.name} ${c.level}`)).toEqual(['Schurke 2', 'Mönch 1']);
    expect(card.totalLevel).toBe(3);
    expect(card.species).toBe('Waldelf');
    expect(Object.keys(card)).not.toEqual(expect.arrayContaining(['abilities']));
    expect(JSON.stringify(card)).not.toMatch(/inventory|attacks|hpMax/);
  });
});

describe('renderUntrustedMarkdown', () => {
  it('macht aus HTML, Bildern und Skript-Links harmlosen Text', async () => {
    const { renderUntrustedMarkdown } = await import('../../src/lib/utils/markdown');
    const html = renderUntrustedMarkdown('<img src=x onerror=alert(1)>\n\n[klick](javascript:alert(1)) ![b](http://x/y.png) [ok](https://example.org)');
    expect(html).not.toMatch(/<img|javascript:|onerror=alert[^)]*>/);
    expect(html).toContain('&lt;img');
    expect(html).toContain('<a href="https://example.org"');
  });
});

describe('defangHtml', () => {
  it('entschärft spitze Klammern in allen Texten, Zahlen bleiben', async () => {
    const { defangHtml } = await import('../../src/lib/services/sharing/defang');
    expect(defangHtml({ a: '<b>', n: 3, l: ['<x>'], o: { t: 'ok' } })).toEqual({ a: '＜b>', n: 3, l: ['＜x>'], o: { t: 'ok' } });
  });
});
