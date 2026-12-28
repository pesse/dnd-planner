/**
 * Der Dokumentbau: Hülle, Auswahl, Entwertung — und die Übungs-Senke, die zuvor über die
 * Taendler-Felder geprüft wurde (`characterProficienciesPdf`, mit derselben Fixture).
 *
 *   npm run test -- characterSheetHtml
 */
import { describe, expect, it } from 'vitest';
import { characterSchema } from '../../src/lib/schemas/characterSchema';
import { buildCharacterSheetHtml } from '../../src/lib/print/character/document';
import { defaultSelection, sheetSections } from '../../src/lib/print/character/sections';
import type { CharacterPrintData } from '../../src/lib/print/character/pages/types';
import { savingThrowDerivations } from '../../src/lib/domain/derived/savingThrows';
import type { SpellQuotaGroup } from '../../src/lib/domain/spellcasting/grouped';
import { allProficienciesCharacter } from '../fixtures/character-all-proficiencies';
import { effectiveProficiencyBonus } from '../../src/lib/domain/core/classProgression';
import { groupedSpell } from '../support/groupedSpell';

const dataFor = (character: CharacterPrintData['character']): CharacterPrintData => ({
  character,
  scores: character.abilities,
  portraitUrl: '',
  companionImageUrl: '',
  freetext: '',
  attacks: [],
  saves: savingThrowDerivations({ mods: character.mods, profBonus: effectiveProficiencyBonus(character), saveProfs: character.saveProfs, sources: [] }),
  auras: [],
  defenses: [],
  initiativeAdvantage: false,
  deathSaveAdvantage: false,
  acForms: [],
  acSituational: [],
  saveNotes: [],
  attackNotes: [],
  skillAdvantage: [],
  skillNotes: [],
  movement: [],
  features: { speciesGroups: [], classGroups: [], backgroundGroups: [], featEntries: [], orphanChoices: [] },
  grouped: { sources: [], resources: [], extra: [], issues: [], blocks: [] },
  mastery: { allowance: 0, className: '', meleeOnly: false, weapons: [] },
  pools: [],
  resources: [],
  values: [],
  cardItems: [],
  figure: null,
  images: [],
  spellCards: '',
  itemCards: '',
});

const build = (d: CharacterPrintData, over: Record<string, boolean> = {}): string =>
  buildCharacterSheetHtml(d, { ...defaultSelection(sheetSections(d)), ...over });

const full = () => build(dataFor(allProficienciesCharacter));

/** Auf den Blocktitel prüfen, nicht auf das blanke Wort — das steht auch im Stylesheet. */
const title = (label: string) => `<span class="btitle">${label}</span>`;

const quota = (over: Partial<SpellQuotaGroup>): SpellQuotaGroup => ({
  sourceId: 'cls:wizard', quotaId: 'q', label: 'Vorbereitet', cast: [], castNote: '', swapNote: '',
  levels: [], lists: [], schools: [], ritual: false, from: null, into: null, castableIn: null, waivers: [],
  count: 0, tier: 'prepared', fixed: false, spells: [], open: 0, ...over,
});

const wizardSource = (quotas: SpellQuotaGroup[]) => ({
  id: 'cls:wizard', label: 'Magier', featureDe: '', abilityDe: 'Intelligenz',
  abilityOptions: [], saveDC: 13, attackBonus: 5, quotas,
});

describe('HTML-Charakterbogen', () => {
  it('liefert genau ein A4-Dokument', () => {
    const html = full();

    expect(html.match(/<!DOCTYPE html>/g)).toHaveLength(1);
    expect(html.match(/@page \{ size: A4 portrait/g)).toHaveLength(1);
    expect(html).toContain('<title>Miriel Sturmklinge – Charakterbogen</title>');
  });

  it('bleibt im Dunkelmodus und im Windows-Kontrastdesign helles Papier', () => {
    const html = full();

    expect(html).toContain('color-scheme: only light');
    expect(html).toContain('forced-color-adjust: none');
  });

  it('bringt jede Übungsquelle auf den Bogen: Kategorien als Ringe, Einzelwaffe und Freitext als Text', () => {
    const html = full();

    expect(html).toContain('<i class="pm on"></i>Einfache Waffen');
    expect(html).toContain('<i class="pm on"></i>Kriegswaffen');
    expect(html).toContain('<i class="pm on"></i>Schilde');
    expect(html).toContain('<span class="o-plbl">Sonstige Waffen</span>Kurzschwert, Kriegswaffen mit Finesse');
  });

  it('lässt die Waffenzeile ganz weg, wenn weder Einzelwaffe noch Freitext da ist', () => {
    const bare = characterSchema.parse({
      ...allProficienciesCharacter,
      proficiencies: { individualWeapons: [], otherWeapons: '   ' },
      tools: [], languages: [],
    });
    const html = build(dataFor(bare));

    // Der Druck ist Ausgabe: ohne Wert keine Beschriftung, kein Feld.
    expect(html).not.toContain('<span class="o-plbl">Sonstige Waffen</span>');
    expect(html).not.toContain('Kriegswaffen mit Finesse');
  });

  it('nimmt eine abgewählte Sektion aus dem Dokument', () => {
    const d = dataFor(allProficienciesCharacter);

    expect(build(d)).toContain(title('Ausrüstung &amp; Geldmittel'));
    expect(build(d, { inventory: false })).not.toContain(title('Ausrüstung &amp; Geldmittel'));
  });

  it('lässt eine Seite ganz weg, für die nichts gewählt ist', () => {
    const d = dataFor(allProficienciesCharacter);
    const onlyOverview = Object.fromEntries(sheetSections(d).map((s) => [s.id, s.page === 'overview']));
    const withoutOverview = Object.fromEntries(sheetSections(d).map((s) => [s.id, s.page !== 'overview']));

    expect(buildCharacterSheetHtml(d, onlyOverview)).not.toContain('<div class="page">');
    expect(buildCharacterSheetHtml(d, withoutOverview)).not.toContain('<section class="sheet">');
    expect(buildCharacterSheetHtml(d, withoutOverview).match(/<div class="page">/g)).toHaveLength(1);
  });

  it('hält für Übersicht ohne Folgeseite eine verborgene Auffangseite bereit', () => {
    const d = dataFor(allProficienciesCharacter);
    const onlyOverview = Object.fromEntries(sheetSections(d).map((s) => [s.id, s.page === 'overview']));
    const html = buildCharacterSheetHtml(d, onlyOverview);

    expect(html).toMatch(/<\/section><div class="page o-spill" hidden>/);
    expect(html).toContain('<script>');
  });

  it('entwertet Zeichen, die sonst Markup wären', () => {
    const tricky = characterSchema.parse({ ...allProficienciesCharacter, name: 'Bob & <script>' });

    const html = build(dataFor(tricky));
    expect(html).toContain('Bob &amp; &lt;script&gt;');
    expect(html.match(/<script>/g)).toHaveLength(1);
  });

  it('zählt den Vorrat als Kästchen und den Hinterhältigen Angriff als Wert', () => {
    const d = dataFor(allProficienciesCharacter);
    d.resources = [{
      id: 'srd-2024_sorcerer_font-of-magic/points', featureKey: 'srd-2024_sorcerer_font-of-magic',
      labelDe: 'Zaubereipunkte', origin: 'class', classKey: 'srd-2024_sorcerer', recharge: 'long-rest', shortRestRegain: 0,
      shared: '', kind: 'points', die: '', max: [3], additions: [], restoreDe: [], notesDe: [],
    }];
    d.values = [{
      className: 'Schurke',
      tracks: [{ column: 'Sneak Attack', label: 'Hinterhältiger Angriff', text: '2d6' }],
    }];
    const html = build(d);
    // Alle Vorräte stehen am Kopf des Zauberblatts; davor liegen die Kästchen der Übersicht.
    const top = html.split('class="sp-top"')[1];

    expect(top).toContain(title('Zaubereipunkte'));
    expect(top).toContain('Lange Rast');
    expect(top.match(/<i class="tick"><\/i>/g)).toHaveLength(3);
    expect(top).toContain(title('Werte'));
    expect(top).toContain('<span class="res-value">2d6</span>');
  });

  it('stellt die Zauberliste als `sp-list` direkt hinter den Vorrat', () => {
    const d = dataFor(allProficienciesCharacter);
    d.resources = [{
      id: 'srd-2024_wizard_spellcasting/slots', featureKey: 'srd-2024_wizard_spellcasting',
      labelDe: 'Zauberplätze', origin: 'class', classKey: 'srd-2024_wizard', recharge: 'long-rest', shortRestRegain: 0,
      shared: '', kind: 'points', die: '', max: [2], additions: [], restoreDe: [], notesDe: [],
    }];
    d.grouped = {
      sources: [wizardSource([quota({ spells: [groupedSpell({ key: 'shield', label: 'Schild', level: 1, ritual: false })] })])],
      resources: [], extra: [], issues: [], blocks: [],
    };
    const html = build(d);

    // Diese Nachbarschaft trägt `.sp-top + .sp-list { break-before: avoid }`: bricht das Blatt,
    // dann vor dem Vorrat statt zwischen ihm und der Liste.
    expect(html).toMatch(/<\/div><section class="block sp-list/);
  });

  it('füllt das Häkchen für vorbereitete Zauber und lässt das Zauberbuch leer', () => {
    const bolt = groupedSpell({ key: 'magic-missile', label: 'Magisches Geschoss', level: 1, ritual: false });
    const shield = groupedSpell({ key: 'shield', label: 'Schild', level: 1, ritual: false });
    const d = dataFor(allProficienciesCharacter);
    d.grouped = {
      sources: [wizardSource([
        quota({ quotaId: 'book', label: 'Zauberbuch', tier: 'known', spells: [bolt, shield] }),
        quota({ quotaId: 'prepared', tier: 'prepared', spells: [bolt] }),
      ])],
      resources: [], extra: [], issues: [], blocks: [],
    };
    const html = build(d);

    expect(html).toContain('<i class="cbox on"></i><span class="sname">Magisches Geschoss</span>');
    expect(html).toContain('<i class="cbox"></i><span class="sname">Schild</span>');
  });

  it('führt einen Zauber je Quelle einmal, mit dem Hinweis, der etwas sagt', () => {
    const bolt = groupedSpell({ key: 'fire-bolt', label: 'Feuerpfeil', level: 0, ritual: false });
    const bolt2 = groupedSpell({ key: 'magic-missile', label: 'Magisches Geschoss', level: 1, ritual: false });
    const d = dataFor(allProficienciesCharacter);
    d.grouped = {
      sources: [wizardSource([
        quota({ quotaId: 'book', label: 'Zauberbuch', spells: [bolt, bolt2] }),
        quota({
          quotaId: 'prepared', cast: [{ kind: 'slots', pool: 'standard' }], castNote: 'über Zauberplätze',
          from: { quotas: [{ sourceId: 'cls:wizard', quotaId: 'book' }], label: 'Zauberbuch', spells: [] },
          spells: [bolt2],
        }),
        quota({
          quotaId: 'mastery', label: 'Gewährt', fixed: true, spells: [bolt2],
          cast: [{ kind: 'uses', per: 'long-rest', count: 1 }], castNote: '1× ohne Zauberplatz pro Lange Rast',
        }),
      ])],
      resources: [], extra: [], issues: [], blocks: [],
    };
    const html = build(d);

    expect(html.match(/Magisches Geschoss/g)).toHaveLength(1);
    expect(html).toContain('<span class="spell-note">1× ohne Zauberplatz pro Lange Rast</span>');
    // Der Normalweg bleibt stumm: das Zauberbuch speist „vorbereitet", die Plätze stehen als Kasten.
    expect(html).not.toContain('über Zauberplätze');
    // Die Herkunft des Kontingents ist keine Tischinformation, nur der Wirkweg.
    expect(html).not.toContain('Gewährt');
  });

  it('druckt nur, was eingetragen ist — Zeilen zum Nachtragen gibt es nur für offene Wahlen', () => {
    const d = dataFor(allProficienciesCharacter);
    d.attacks = [{ origin: null, name: 'Kurzschwert', bonus: '5', damage: '1W6+3', type: 'Stich', range: '1,5 m', note: '', effects: [] }];
    d.grouped = {
      ...d.grouped,
      sources: [wizardSource([
        quota({ spells: [groupedSpell({ key: 'fire-bolt', label: 'Feuerpfeil', level: 0, ritual: false })] }),
        quota({ quotaId: 'offen', label: 'Zaubertricks', open: 2 }),
      ])],
    };
    const html = build(d);

    // Angriffe: der eine eingetragene, dazu leere Zeilen zum Nachtragen, keine Beschreibungsfläche.
    const attacks = html.split('<table class="o-atk">')[1].split('</table>')[0];
    expect(attacks.match(/<tr>/g)).toHaveLength(1 + 1);
    // Die Schreiblinien stehen in eigener Tabelle, die der Kastenrand abschneidet.
    const fill = html.split('<div class="o-atkfill">')[1].split('</div>')[0];
    expect(fill.match(/<span class="wcell"><\/span>/g)!.length).toBeGreaterThan(30);
    expect(attacks).not.toContain('Beschreibung');
    // Zauber: eine Zeile je gewähltem Zauber, plus eine je offener Wahl.
    expect(html.match(/<span class="sname write"><\/span>/g)).toHaveLength(2);
  });

  it('druckt Lagen-Zuschläge zur RK und bedingten Vorteil auf Fertigkeiten', () => {
    const d = dataFor(allProficienciesCharacter);
    d.acSituational = ['+2 gegen Fernkampf'];
    d.skillNotes = [{ scopeDe: 'Heimlichkeit', text: 'Vorteil (Schleicher): in gedämpftem Licht' }];
    const html = build(d);

    expect(html.split('class="o-disc o-shield"')[1]).toContain('<span class="o-disc-alt">+2 gegen Fernkampf</span>');
    expect(html.split('<span class="tcap">Fertigkeiten</span>')[0].split('o-skills')[1]).toContain('<b>Heimlichkeit</b> Vorteil (Schleicher): in gedämpftem Licht');
  });

  it('hängt die Angriffsnotiz unter den Namen', () => {
    const d = dataFor(allProficienciesCharacter);
    d.attacks = [{
      origin: null, name: 'Flammenzunge', bonus: '8', damage: '1W8+5', type: 'Hieb', range: 'Nah',
      note: '+1W6 jede lange Rast', effects: [],
    }];
    const attacks = build(d).split('<table class="o-atk">')[1].split('</table>')[0];

    expect(attacks).toContain('<span class="anote">+1W6 jede lange Rast</span>');
    expect(attacks).toContain('<tr class="has-note">');
    expect(attacks).not.toContain('wcell');
  });

  it('kennzeichnet Herkunft von Zeilen und Fußnoten, die Legende sitzt oben auf dem Rahmen', () => {
    const d = dataFor(allProficienciesCharacter);
    d.attacks = [
      { origin: 'weapon', name: 'Langbogen', bonus: '7', damage: '1W8+3', type: 'Stich', range: '45/180 m', note: '', effects: [] },
      { origin: null, name: 'Handgetippt', bonus: '2', damage: '1W4', type: 'Wucht', range: 'Nah', note: '', effects: [] },
    ];
    d.attackNotes = [{ origin: 'spell', labelDe: 'Zeichen des Jägers', text: 'Zeichen des Jägers +1W6 Energieschaden: gegen das markierte Ziel' }];
    const box = build(d).split('<table class="o-atk">')[1];
    const attacks = box.split('</table>')[0];

    expect(box.match(/atk-origin-weapon/g)).toHaveLength(2);
    expect(attacks).toContain('<b>Zeichen des Jägers</b> +1W6 Energieschaden');
    const legend = box.split('<span class="tlegend">')[1].split('</div>')[0];
    expect(legend).toMatch(/Waffe.*Zauber/);
    expect(legend).not.toContain('Merkmal');
    expect(attacks).toContain('<tr class="atk-note">');
  });

  it('druckt keinen beschrifteten Kasten ohne Wert', () => {
    const bare = characterSchema.parse({
      ...allProficienciesCharacter,
      ac: '', initiative: '', speed: '', hitDice: '', passivePerception: '',
      playerName: '', xp: '', classFeatures: '',
    });
    const html = build(dataFor(bare));

    for (const label of ['Passive Wahrnehmung', 'Spieler*in', 'Erfahrungspunkte',
      'Klassenmerkmale']) {
      expect(html, label).not.toContain(`>${label}<`);
    }
    // Was sich im Spiel ändert, steht auch leer — der Kasten ist dann die Schreibfläche.
    for (const label of ['Initiative', 'Bewegungsrate']) {
      expect(html, label).toContain(`>${label}<`);
    }
    expect(html).toContain('class="o-disc o-shield"');
    // Was im Spiel abgestrichen wird, bleibt: die Trefferpunkt-Fläche und die Todesretter.
    expect(html).toContain('>Aktuelle Trefferpunkte<');
    expect(html).toContain('>Rettungswürfe gegen Tod<');
    // Ohne Gesamtwert bleibt der Trefferwürfel-Kasten, aber ohne seine Kopfzeile.
    expect(html).toContain('>Trefferwürfel<');
    expect(html).not.toContain('>Gesamt<');
  });

  it('bricht Freitext in Absätze, auch mit CRLF, und macht Gliederungszeilen zu Zwischentiteln', () => {
    const text = '[Klassenmerkmale]\r\nErster Absatz.\r\n\r\n[Eigenschaften]\r\nZweiter Absatz.';
    const d = dataFor(characterSchema.parse({ ...allProficienciesCharacter, classFeatures: text }));
    const html = build(d);

    // Die führende Zeile wiederholt den Kastentitel und fällt weg, die spätere gliedert.
    expect(html).toContain('<p>Erster Absatz.</p>');
    expect(html).toContain('<b class="phead">Eigenschaften</b><br>Zweiter Absatz.');
    expect(html).not.toContain('[Klassenmerkmale]');
    expect(html).not.toContain('[Eigenschaften]');
  });

  it('hält im Ausrüstungskasten Platz frei und stellt alle fünf Münzsorten an seinen rechten Rand', () => {
    const money = (html: string) => html.split('class="inv-money"')[1].split('</section>')[0];
    const html = full();

    // Je Spalte vier Zeilen zum Nachtragen — der Kasten hat kein eigenes Notizfeld.
    const inventory = html.split('class="block wide long inv"')[1].split('</section>')[0];
    expect(inventory.match(/<span class="wcell"><\/span>/g)).toHaveLength(3 * 4);
    expect(inventory).not.toContain('>Notizen<');
    for (const coin of ['KM', 'SM', 'EM', 'GM', 'PM']) {
      expect(money(html), coin).toContain(coin);
    }

    // Auch ohne Gegenstand und ohne Münze bleibt der Kasten: er ist die Schreibfläche.
    const bare = characterSchema.parse({
      ...allProficienciesCharacter, inventory: [], inventoryNotes: '',
      currency: { km: '', sm: '', em: '', gm: '', pm: '' },
    });
    expect(build(dataFor(bare))).toContain(title('Ausrüstung &amp; Geldmittel'));
  });

  it('hängt gepinnte Merkmale an und lässt sie auf Wunsch weg', () => {
    const d = dataFor(characterSchema.parse({
      ...allProficienciesCharacter,
      pinnedFeatures: ['srd-2024_druid_wild-shape'],
    }));
    d.features = {
      ...d.features,
      classGroups: [{
        title: 'Druide 3', sourceKey: 'srd-2024_druid', unresolved: false,
        features: [{
          name: 'Wildgestalt', desc: 'Du verwandelst dich in ein Tier.',
          gainedAt: 2, key: 'srd-2024_druid_wild-shape',
        }],
      }],
    };

    expect(build(d)).toContain(title('Gepinnte Merkmale'));
    expect(build(d)).toContain('Du verwandelst dich in ein Tier.');
    expect(build(d, { featuresPinned: false })).not.toContain(title('Gepinnte Merkmale'));
  });

  it('nimmt Karten und Karten-Stylesheet nur ins Dokument, wenn sie gewählt sind', () => {
    const d = dataFor(allProficienciesCharacter);
    d.grouped = { ...d.grouped, extra: [groupedSpell({ key: 'fire-bolt', label: 'Feuerpfeil', level: 0, ritual: false })] };
    d.spellCards = '<div class="cards">EINE KARTE</div>';

    expect(build(d)).not.toContain('EINE KARTE');
    expect(build(d, { spellCards: true })).toContain('EINE KARTE');
    expect(build(d, { spellCards: true })).toContain('@page cards');
  });

  it('hängt die Gegenstandskarten als eigenen Satz Blätter an, ohne Bogen-Kopfzeile', () => {
    const d = dataFor(allProficienciesCharacter);
    d.cardItems = [{ info: { name: 'Longsword', category: 'weapon', rarity: '', path: 'x', magic: false } }];
    d.itemCards = '<div class="cards">GEGENSTANDSKARTE</div>';

    expect(build(d, { itemCards: false })).not.toContain('GEGENSTANDSKARTE');
    const html = build(d);
    expect(html).toContain('GEGENSTANDSKARTE');
    expect(html).toContain('@page cards');
    // Das Kartenraster bringt seine eigene Seite mit: kein zusätzlicher Bogen-Kopf.
    expect(html.split('page-head').length).toBe(build(d, { itemCards: false }).split('page-head').length);
  });

  it('druckt markierte Bilder als Karten, die Unterschrift entwertet und nur wo vorhanden', () => {
    const d = dataFor(allProficienciesCharacter);
    expect(sheetSections(d).some((s) => s.id === 'imageCards')).toBe(false);

    d.images = [{ url: 'asset://a.png', label: 'Drache <3' }, { url: '/art/x.avif', label: '' }];
    const html = build(d);
    expect(html).toContain('<img src="asset://a.png"');
    expect(html).toContain('<div class="img-cap">Drache &lt;3</div>');
    expect(html.split('img-cap').length - 1).toBe(1 + 1); // eine Unterschrift, eine CSS-Regel
    expect(html).toContain('@page cards');
    // Sieben Leerkarten füllen das 3×3-Blatt auf.
    expect(html.split('card empty').length - 1).toBe(7);
    expect(build(d, { imageCards: false })).not.toContain('img-card"');
  });
});
