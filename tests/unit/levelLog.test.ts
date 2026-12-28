/**
 * Aufstieg protokollieren und zurücknehmen: unberührt verlustfrei, sonst ohne spätere
 * Änderungen zu verlieren.
 *
 *   npm run test -- tests/unit/levelLog
 */
import { describe, expect, it } from 'vitest';
import { characterSchema, type Character } from '../../src/lib/schemas/characterSchema';
import { formatClassLevel } from '../../src/lib/schemas/classLevelText';
import { levelUpInputsSchema } from '../../src/lib/schemas/levelLog';
import type { Change } from '../../src/lib/schemas/levelUp';
import { applyChanges } from '../../src/lib/services/applyChanges';
import { diffList } from '../../src/lib/domain/levelLog/diff';
import { canUndoLevelUp, lastLevelUp, undoLastLevelUp, withLevelLog } from '../../src/lib/domain/levelLog/levelLog';

const WIZARD = 'srd-2024_wizard';
const base = (extra: object = {}): Character =>
  characterSchema.parse({
    name: 'Testfigur',
    classes: [{ sourceKey: WIZARD, name: 'Magier', level: 3 }],
    classLevel: 'Magier 3',
    abilities: { str: 8, dex: 14, con: 14, int: 17, wis: 10, cha: 10 },
    mods: { str: -1, dex: 2, con: 2, int: 3, wis: 0, cha: 0 },
    hpMax: '20', hpDiceTotal: 14, classFeatures: 'Arkane Erholung', languages: ['Elfisch'],
    skills: { Religion: { value: 0, prof: false, exp: false } },
    features: [{ sourceKey: 'stil-a', gainedAt: 1 }, { sourceKey: 'x', choice: 'A', gainedAt: 1, choiceId: 'q' }],
    optionPicks: [{ sourceKey: 'pool', value: 'A' }, { sourceKey: 'fremd', value: 'Z' }, { sourceKey: 'pool', value: 'B' }],
    ...extra,
  });

const meta = { step: '', source: '', label: '' };
const CHANGES: Change[] = [
  { target: 'hpMax', value: 6, ...meta },
  { target: 'hpDiceTotal', value: 18, ...meta },
  { target: 'ability', ability: 'int', value: 2, max: 20, ...meta },
  { target: 'expertise', skill: 'Religion', ...meta },
  { target: 'language', value: 'Zwergisch', ...meta },
  { target: 'cantrip', name: '', key: 'licht', sourceId: 'wiz', quotaId: 'cantrips', ...meta },
  { target: 'cantrip', name: '', key: 'hand', ...meta },
  { target: 'featRemoved', sourceKey: 'stil-a', ...meta },
  { target: 'feat', sourceKey: 'stil-b', name: 'B', gainedAt: 4, ...meta },
  { target: 'optionPicks', sourceKey: 'pool', values: [{ value: 'B', valueDe: '' }, { value: 'C', valueDe: '' }], ...meta },
  { target: 'featureGained', name: 'M', sourceKey: 'merkmal', pinned: true, ...meta },
  { target: 'classFeaturesText', mode: 'replace', value: 'Arkane Erholung\nNeue Zeile', ...meta },
];

function levelUp(before: Character, opts: { from?: number; to?: number; subclass?: boolean; changes?: Change[] } = {}): Character {
  const { from = 3, to = 4, changes = CHANGES } = opts;
  const after = structuredClone(before);
  if (from === 0) after.classes.push({ sourceKey: 'neu', name: 'Neu', level: to });
  else after.classes[0].level = to;
  if (opts.subclass) Object.assign(after.classes[0], { subclassKey: 'evoker', subclassName: 'Hervorrufer' });
  after.classLevel = formatClassLevel(after.classes);
  applyChanges(after, changes, { classIndex: 0 });
  const inputs = levelUpInputsSchema.parse(opts.subclass ? { subclass: { key: 'evoker', name: 'Hervorrufer' } } : {});
  return withLevelLog(before, after, { sourceKey: from === 0 ? 'neu' : WIZARD, klasseName: 'Magier', fromLevel: from, toLevel: to }, inputs);
}

/** Wie nach Speichern und Laden. */
const reload = (c: Character): Character => characterSchema.parse(JSON.parse(JSON.stringify(c)));

describe('unberührter Aufstieg', () => {
  it('kommt nach Speichern und Laden exakt auf den Stand davor', () => {
    const before = base();
    const undone = undoLastLevelUp(reload(levelUp(before)))!;
    expect(undone.conflicts).toEqual([]);
    expect(undone.missing).toEqual([]);
    expect(undone.character).toEqual(before);
  });

  it('nimmt Subklasse und neue Klasse mit zurück', () => {
    const before = base();
    expect(undoLastLevelUp(levelUp(before, { subclass: true }))!.character).toEqual(before);
    expect(undoLastLevelUp(levelUp(before, { from: 0, to: 1 }))!.character.classes).toEqual(before.classes);
  });

  it('nimmt mehrere Aufstiege der Reihe nach zurück', () => {
    const first = base();
    const second = levelUp(first);
    const third = levelUp(second, { from: 4, to: 5, changes: [{ target: 'language', value: 'Orkisch', ...meta }] });
    const back = undoLastLevelUp(third)!.character;
    expect(back).toEqual(second);
    expect(undoLastLevelUp(back)!.character).toEqual(first);
  });

  it('stellt ein vorher fehlendes Feld wieder als fehlend her', () => {
    const before = base({ hpDiceTotal: undefined });
    expect('hpDiceTotal' in undoLastLevelUp(levelUp(before))!.character).toBe(false);
  });
});

describe('Aufstieg mit späteren Änderungen', () => {
  it('behält Inventar, Geld und danach Dazugekommenes', () => {
    const c = levelUp(base());
    c.inventory.push({ name: 'Seil', count: '1', weight: '' });
    c.currency.gm = '50';
    c.languages.push('Drakonisch');
    c.classFeatures = `Vorweg\n${c.classFeatures}\nEigene Notiz`;
    const { character, conflicts } = undoLastLevelUp(c)!;
    expect(conflicts).toEqual([]);
    expect(character.inventory).toHaveLength(1);
    expect(character.currency.gm).toBe('50');
    expect(character.languages).toEqual(['Elfisch', 'Drakonisch']);
    expect(character.classFeatures).toBe('Vorweg\nArkane Erholung\nEigene Notiz');
  });

  it('zieht bei einem weiter erhöhten Attribut nur den Zuwachs ab und bietet die Alternativen an', () => {
    const c = levelUp(base());
    c.abilities.int = 20;
    const undone = undoLastLevelUp(c)!;
    expect(undone.conflicts).toMatchObject([{ id: 'abilities.int', current: 20, before: 17, subtracted: 18, resolution: 'subtract' }]);
    expect(undone.character.abilities.int).toBe(18);
    expect(undone.character.mods.int).toBe(4);
    const pick = (r: 'keep' | 'before') => undoLastLevelUp(c, { resolutions: { 'abilities.int': r } })!.character.abilities.int;
    expect([pick('keep'), pick('before')]).toEqual([20, 17]);
  });

  it('lässt ein auf Rechnung umgestelltes TP-Maximum leer', () => {
    const c = levelUp(base());
    c.hpMax = '';
    expect(undoLastLevelUp(c)!.character.hpMax).toBe('');
  });

  it('meldet einen ersetzten Zauber und lässt den Ersatz stehen', () => {
    const c = levelUp(base());
    c.spellcasting.sources.wiz.picks.cantrips = ['feuer'];
    const { character, missing } = undoLastLevelUp(c)!;
    expect(missing).toEqual([{ path: ['spellcasting', 'sources', 'wiz', 'picks', 'cantrips'], value: 'licht' }]);
    expect(character.spellcasting.sources.wiz.picks.cantrips).toEqual(['feuer']);
  });

  it('entfernt eine Merkmals-Wahl auch mit geänderter Antwort', () => {
    const choice: Change = { target: 'featureChoice', sourceKey: 'f', choiceId: 'q1', choice: 'A', choiceDe: 'A', gainedAt: 4, ...meta };
    const c = levelUp(base(), { changes: [choice] });
    c.features.at(-1)!.choice = 'B';
    const { character, missing } = undoLastLevelUp(c)!;
    expect(missing).toEqual([]);
    expect(character.features).toEqual(base().features);
  });
});

it('verweigert das Zurücknehmen, wenn die Stufe von Hand geändert wurde', () => {
  const c = levelUp(base());
  c.classes[0].level = 5;
  expect(canUndoLevelUp(c, lastLevelUp(c)!)).toBe(false);
  expect(undoLastLevelUp(c)).toBeNull();
  expect(undoLastLevelUp(base())).toBeNull();
});

it('diffList erkennt Tausch und Verschiebung', () => {
  expect(diffList(['a', 'b'], ['b', 'a', 'c'])).toMatchObject({ removed: [{ value: 'a' }], added: [{ value: 'a' }, { value: 'c' }] });
});
