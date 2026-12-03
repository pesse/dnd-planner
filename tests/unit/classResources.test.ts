/**
 * Die Klassifikation der Klassentabellen-Spalten: skalierender Wert oder nicht auf dem Bogen.
 * Ohne Vault und ohne LLM — die Spalten kommen als rohes Record herein.
 */
import { describe, expect, it } from 'vitest';
import { CLASS_RESOURCE_COLUMNS, valueTracks } from '../../src/lib/domain/classResources';
import { classValuesOf } from '../../src/lib/domain/derived/classValues';
import { classProgressionSchema } from '../../src/lib/schemas/classProgression';

const byColumn = (columns: Record<string, string>): Record<string, { label: string; text: string }> =>
  Object.fromEntries(valueTracks(columns).map((t) => [t.column, t]));

describe('Werte aus der Klassentabelle', () => {
  it('druckt einen Würfelwert in Bogen-Schreibweise', () => {
    // Der Bogen ist deutsch: die Tabelle liefert `2d6`, gedruckt wird `2W6`.
    expect(byColumn({ 'Sneak Attack': '2d6' })['Sneak Attack']).toMatchObject({
      label: 'Hinterhältiger Angriff',
      text: '2W6',
    });
  });

  it('lässt weg, was schon anderswo auf dem Bogen steht', () => {
    const t = byColumn({
      '1st': '4', '5th': '2', Cantrips: '3', 'Cantrips Known': '3', 'Prepared Spells': '9',
      'Proficiency Bonus': '+3', 'Weapon Mastery': '3', 'Eldritch Invocations': '5',
      'Spell Slots': '2', 'Slot Level': '3',
    });

    expect(t).toEqual({});
  });

  it('lässt die Zähler-Spalten und den Bardenwürfel den Vorräten', () => {
    expect(byColumn({ Rages: '3', 'Wild Shape': '2', 'Sorcery Points': '5', 'Bardic Die': 'D8' })).toEqual({});
  });

  it('übergeht eine unbekannte Spalte, statt zu werfen', () => {
    expect(() => valueTracks({ 'Homebrew Punkte': '4' })).not.toThrow();
    expect(byColumn({ 'Homebrew Punkte': '4', 'Sneak Attack': '1d6' })).toHaveProperty('Sneak Attack');
  });

  it('wertet Leerzeichen und Gedankenstrich als „gibt es auf dieser Stufe nicht"', () => {
    expect(byColumn({ 'Rage Damage': '', 'Sneak Attack': '—', 'Martial Arts': '-' })).toEqual({});
  });

  it('hält die Reihenfolge der Tabelle, nicht die des Eingangs', () => {
    const order = valueTracks({ 'Sneak Attack': '2d6', 'Rage Damage': '+2' }).map((t) => t.column);
    const expected = Object.keys(CLASS_RESOURCE_COLUMNS).filter((c) => order.includes(c));

    expect(order).toEqual(expected);
  });
});

describe('Klassenwerte eines Charakters (Bogen und Druck)', () => {
  const prog = (key: string, rows: Record<number, Record<string, string>>) => classProgressionSchema.parse({
    key, source: 'homebrew-sam', name: key, nameDe: key,
    levels: Object.entries(rows).map(([level, columns]) => ({ level: Number(level), columns })),
    features: [],
  });

  it('liest die Spalten auf der Klassenstufe, die Subklasse ergänzt', () => {
    const rogue = prog('test_rogue', { 3: { 'Sneak Attack': '2d6' }, 5: { 'Sneak Attack': '3d6' } });
    const sub = prog('test_sub', { 5: { 'Martial Arts': '1d6' } });
    expect(classValuesOf('Schurke', rogue, sub, 5)).toEqual({
      className: 'Schurke',
      tracks: [
        { column: 'Sneak Attack', label: 'Hinterhältiger Angriff', text: '3W6' },
        { column: 'Martial Arts', label: 'Kampfkunst', text: '1W6' },
      ],
    });
  });

  it('liefert nichts ohne Wertespalte', () => {
    expect(classValuesOf('Magier', prog('test_wizard', { 1: { Cantrips: '3' } }), null, 1)).toBeNull();
  });
});
