/**
 * Gerechnete Kampfwerte: Bewegung aus den Merkmalen, Übungsbonus aus der Stufe, Initiative aus
 * GES und deklarierten Zuschlägen, jeweils samt benannter Anpassungen.
 *
 *   npm run test -- combatFallbacks
 */
import { describe, expect, it } from 'vitest';
import { combatFallbacks, withCombatFallbacks } from '../../src/lib/domain/derived/combatFallbacks';
import { effectiveProficiencyBonus } from '../../src/lib/domain/core/classProgression';
import { combatTips } from '../../src/lib/services/characterSheetTips';
import { featureGrantSchema } from '../../src/lib/schemas/grants';
import { testCharacter } from '../support/testCharacter';
import type { CharacterClass } from '../../src/lib/schemas/characterSchema';
import { emptyCombatAdjustments, type CombatAdjustments } from '../../src/lib/schemas/combatAdjustment';

const cls = (level: number) => ({ sourceKey: 'srd-2024_fighter', name: 'Kämpfer', level }) as CharacterClass;
const mods = (dex: number, wis = 0) => ({ str: 0, dex, con: 0, int: 0, wis, cha: 0 });
type Input = Parameters<typeof combatFallbacks>[0];
const fb = (classes: CharacterClass[], acTotal: number | null, features: Input['features'], dexMod = 0, more: Partial<Input> = {}) =>
  combatFallbacks({ classes, acTotal, hpTotal: null, features, mods: mods(dexMod), ...more });
const adjustments = (over: Partial<CombatAdjustments>): CombatAdjustments => ({ ...emptyCombatAdjustments(), ...over });
const initiativeFeature = (name: string, initiative: unknown[]) => ({ name, grants: featureGrantSchema.parse({ initiative }) });
const speedFeature = (speedFeet: number, name = 'Volk') => ({ name, grants: featureGrantSchema.parse({ properties: { speedFeet } }) });

describe('combatFallbacks', () => {
  it('rechnet die deklarierte Bewegung in Meter mit Komma um', () => {
    expect(fb([cls(1)], 14, [speedFeature(30)]).speed).toBe('9');
    expect(fb([cls(1)], 14, [speedFeature(25)]).speed).toBe('7,5');
  });

  it('nimmt die höchste Deklaration und bleibt ohne leer', () => {
    expect(fb([cls(1)], null, [speedFeature(30), speedFeature(35, 'Flink'), { name: 'Leer' }]).speed).toBe('10,5');
    expect(fb([cls(1)], null, [speedFeature(30), speedFeature(35, 'Flink')]).speedRows).toEqual([{ labelDe: 'Flink', feet: 35 }]);
    expect(fb([cls(1)], null, [{ name: 'Leer' }]).speed).toBe('');
    expect(fb([cls(1)], null, null).speed).toBe('');
  });

  it('leitet den Übungsbonus aus der Gesamtstufe ab', () => {
    expect(fb([cls(4)], null, null).proficiencyBonus).toBe(2);
    expect(fb([cls(3), cls(2)], null, null).proficiencyBonus).toBe(3);
    expect(fb([], null, null).proficiencyBonus).toBe(2);
  });

  it('rechnet die Initiative aus GES, ein Übungsbonus-Zuschlag addiert den wirksamen', () => {
    expect(fb([cls(5)], null, [], 2).initiative).toBe('+2');
    expect(fb([cls(5)], null, [], -1).initiative).toBe('-1');
    const alert = initiativeFeature('Aufmerksam', [{ kind: 'bonus', value: 'proficiency-bonus' }]);
    expect(fb([cls(5)], null, [alert], 2).initiative).toBe('+5');
    expect(fb([cls(5)], null, [alert], 2, { proficiencyBonus: 4 }).initiativeRows)
      .toEqual([{ labelDe: 'GES', value: 2 }, { labelDe: 'Aufmerksam', value: 4 }]);
  });

  it('addiert einen Attributsmodifikator und sammelt Vorteil getrennt', () => {
    const ambusher = initiativeFeature('Fürchterlicher Lauerjäger', [{ kind: 'bonus', value: { abilityMod: 'Wisdom', min: 0 } }]);
    const assassin = initiativeFeature('Attentat', [{ kind: 'advantage' }]);
    const r = fb([cls(3)], null, [ambusher, assassin, assassin], 0, { mods: mods(3, 2) });
    expect(r.initiative).toBe('+5');
    expect(r.initiativeAdvantage).toEqual(['Attentat']);
    expect(combatTips({ initiative: '', speed: '', hpCurrent: '', hpMax: '' }, r).initiative).toContain('Vorteil (Attentat)');
  });

  it('zählt Anpassungen als eigene Posten auf Initiative und Bewegung', () => {
    const adj = adjustments({
      initiative: [{ amount: 1, reason: 'Segen des Spielleiters' }],
      speed: [{ amount: 5, reason: '' }],
    });
    const out = fb([cls(5)], null, [speedFeature(30, 'Elf')], 2, { combatAdjustments: adj });
    expect(out.initiative).toBe('+3');
    expect(out.initiativeRows.at(-1)).toMatchObject({ labelDe: 'Segen des Spielleiters', value: 1 });
    expect(out.speed).toBe('10,5');
    expect(out.speedRows).toEqual([{ labelDe: 'Elf', feet: 30 }, { labelDe: 'Anpassung', feet: 5 }]);
  });

  it('zählt Anpassungen des Übungsbonus, auch in Aufmerksam', () => {
    const adj = adjustments({ proficiencyBonus: [{ amount: 1, reason: 'Ioun-Stein (Meisterschaft)' }] });
    const alert = initiativeFeature('Aufmerksam', [{ kind: 'bonus', value: 'proficiency-bonus' }]);
    const out = fb([cls(5)], null, [alert], 2, { combatAdjustments: adj });
    expect(out.proficiencyBonus).toBe(4);
    expect(out.proficiencyBonusRows).toMatchObject([{ labelDe: 'Stufe 5', value: 3 }, { labelDe: 'Ioun-Stein (Meisterschaft)', value: 1 }]);
    expect(out.initiative).toBe('+6');
  });

  it('lässt eine Bewegungs-Anpassung ohne Deklaration wirkungslos', () => {
    expect(fb([cls(1)], null, [], 0, { combatAdjustments: adjustments({ speed: [{ amount: 5, reason: '' }] }) }).speed).toBe('');
  });
});

describe('withCombatFallbacks', () => {
  const stub = {
    ac: 15, hpMax: 44, hitDice: [{ die: 10, total: 5 }], conMod: 2, speed: '9', speedRows: [], level: 5, proficiencyBonus: 3, proficiencyBonusRows: [],
    initiative: '+2', initiativeRows: [], initiativeAdvantage: [],
  };

  it('rechnet leere Felder, ein eingetragener Altwert gewinnt noch', () => {
    const c = testCharacter('Prüfling Kämpferin');
    const empty = withCombatFallbacks({ ...c, ac: ' ', initiative: '', speed: '', hpCurrent: '', hpMax: '' }, stub);
    expect([empty.ac, empty.initiative, empty.speed, empty.hpMax, empty.hpCurrent]).toEqual(['15', '+2', '9', '44', '44']);

    const kept = withCombatFallbacks({ ...c, ac: '18', initiative: '+4', speed: '7,5', hpMax: '40', hpCurrent: '12' }, stub);
    expect([kept.ac, kept.initiative, kept.speed, kept.hpMax, kept.hpCurrent]).toEqual(['18', '+4', '7,5', '40', '12']);
  });

  it('zeigt die gerechneten Trefferwürfel statt des eingetragenen Texts, sonst den Text', () => {
    const c = { ...testCharacter('Prüfling Kämpferin'), hitDice: '3W10' };
    expect(withCombatFallbacks(c, stub).hitDice).toBe('5W10');
    expect(withCombatFallbacks(c, { ...stub, hitDice: [] }).hitDice).toBe('3W10');
  });

  it('zeigt verbrauchte Trefferwürfel als verbleibend/gesamt', () => {
    const c = { ...testCharacter('Prüfling Kämpferin'), hitDiceSpent: { 10: 2 } };
    expect(withCombatFallbacks(c, stub).hitDice).toBe('3/5W10');
  });

  it('lässt RK und TP-Maximum leer, solange sie nicht berechnet sind', () => {
    const out = withCombatFallbacks({ ...testCharacter('Prüfling Kämpferin'), ac: '', hpMax: '', hpCurrent: '' }, { ...stub, ac: null, hpMax: null });
    expect([out.ac, out.hpMax, out.hpCurrent]).toEqual(['', '', '']);
  });
});

describe('effectiveProficiencyBonus', () => {
  it('nimmt den eingetragenen Wert, sonst den der Stufe — auch für das geleerte Formularfeld', () => {
    expect(effectiveProficiencyBonus({ proficiencyBonus: 4, classes: [cls(1)] })).toBe(4);
    expect(effectiveProficiencyBonus({ classes: [cls(5)] })).toBe(3);
    expect(effectiveProficiencyBonus({ proficiencyBonus: null, classes: [cls(9)] })).toBe(4);
    const ioun = { proficiencyBonus: [{ amount: 1, reason: '' }] };
    expect(effectiveProficiencyBonus({ classes: [cls(5)], combatAdjustments: ioun })).toBe(4);
    expect(effectiveProficiencyBonus({ proficiencyBonus: 3, classes: [cls(5)], combatAdjustments: ioun })).toBe(3);
  });
});

describe('combatTips', () => {
  const fb = {
    ac: 15, hpMax: 40, hitDice: [], conMod: 0, speed: '9', speedRows: [{ labelDe: 'Elf', feet: 30 }], level: 5, proficiencyBonus: 3,
    proficiencyBonusRows: [{ labelDe: 'Stufe 5', value: 3 }],
    initiative: '+5', initiativeRows: [{ labelDe: 'GES', value: 2 }, { labelDe: 'Aufmerksam', value: 3 }], initiativeAdvantage: [],
  };
  const c = { initiative: '', speed: '', hpCurrent: '', hpMax: '', proficiencyBonus: undefined };

  it('nennt die Herkunft und meldet abweichende Einträge', () => {
    const tips = combatTips(c, fb);
    expect(tips.speed).toContain('Elf');
    expect(tips.speed).toContain('30 Fuß');
    expect(tips.proficiencyBonus).toContain('Stufe 5');
    expect(tips.hpCurrent).toContain('TP-Maximum');
    expect(tips.hpCurrent).toContain('40');
    expect(tips.initiative).toContain('Aufmerksam');

    expect(combatTips({ ...c, initiative: '+5' }, fb).initiative).not.toContain('eingetragen');
    expect(combatTips({ ...c, initiative: '+1' }, fb).initiative).toContain('eingetragen +1');

    const stored = combatTips({ ...c, speed: '7,5', hpCurrent: '12', proficiencyBonus: 4 }, fb);
    expect(stored.speed).toContain('eingetragen 7,5 m');
    expect(stored.proficiencyBonus).toContain('eingetragen +4');
    expect(stored.hpCurrent).toBe('');
  });

  it('zeigt ohne Deklaration keine Bewegungs-Herleitung', () => {
    expect(combatTips(c, { ...fb, speedRows: [] }).speed).toBe('');
  });
});

describe('Fertigkeiten im gezeigten Charakter', () => {
  const row = (value: number, prof = false, exp = false) => ({ value, prof, exp });
  const skills = { ArkaneKunde: row(0), Auftreten: row(3, true, true), Heimlichkeit: row(0, true) };
  const shown = (alleskoenner: boolean) => {
    const c = { ...testCharacter('Prüfling Kämpferin'), classes: [cls(2)], proficiencyBonus: undefined, skills, alleskoenner };
    return withCombatFallbacks(c, fb([cls(2)], null, null, 2, { skills, alleskoenner })).skills;
  };

  // Stufenaufstieg im Karte-Tab: Alleskönner gesetzt, die Datei trägt noch den alten Wert.
  it('rechnet Alleskönner auf ungeübte Fertigkeiten, auch gegen den gespeicherten Wert', () => {
    expect(shown(true).ArkaneKunde).toEqual(row(1, false, false));
    expect(shown(true).Akrobatik).toEqual(row(3));
  });

  it('gibt geübten und Expertise-Fertigkeiten keinen halben Übungsbonus dazu', () => {
    expect(shown(true).Heimlichkeit.value).toBe(4);
    expect(shown(true).Auftreten.value).toBe(4);
    expect(shown(false).Akrobatik.value).toBe(2);
  });

  it('rechnet die passive Wahrnehmung aus dem gerechneten Wert, +5 bei Vorteil', () => {
    const wahr = { Wahrnehmung: row(0) };
    const scout = { name: 'Späher', grants: featureGrantSchema.parse({ checks: [{ kind: 'advantage', skills: ['Perception'] }] }) };
    expect(fb([cls(2)], null, null, 0, { skills: wahr, alleskoenner: true, mods: mods(0, 2) }).passivePerception).toBe('13');
    expect(fb([cls(2)], null, [scout], 0, { skills: wahr, mods: mods(0, 2) }).passivePerception).toBe('17');
  });
});
