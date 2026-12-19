import { describe, expect, it } from 'vitest';
import { placeSchema, placeTitle } from '../../src/lib/schemas/place';
import { comparePlaces, newPlace } from '../../src/lib/services/places';

describe('Orte', () => {
  it('füllt einen Ort aus nur einem Namen auf', () => {
    expect(newPlace('Thronsaal')).toEqual({
      name: 'Thronsaal',
      key: '',
      parent: '',
      readAloud: '',
      notes: '',
      creatures: '',
      features: '',
      treasure: '',
      hints: [],
    });
  });

  it('stellt den Schlüssel vor den Namen', () => {
    expect(placeTitle({ name: 'Thronsaal', key: 'P14a' })).toBe('P14a · Thronsaal');
    expect(placeTitle({ name: 'Taverne', key: ' ' })).toBe('Taverne');
  });

  it('sortiert Schlüssel numerisch und Orte ohne Schlüssel ans Ende', () => {
    const places = [
      { key: '', name: 'Taverne' },
      { key: 'P10', name: 'Halle' },
      { key: 'P2', name: 'Tor' },
      { key: 'P14a', name: 'Thronsaal' },
    ];
    expect(places.sort(comparePlaces).map((p) => p.key || p.name)).toEqual(['P2', 'P10', 'P14a', 'Taverne']);
  });

  it('verlangt einen Namen', () => {
    expect(placeSchema.safeParse({ key: 'P1' }).success).toBe(false);
  });
});
