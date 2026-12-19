import { describe, expect, it } from 'vitest';
import { buildPlaceTree, descendants, unattached, type PlaceItem } from '../../src/lib/services/placeTree';

const place = (slug: string, name: string, parent = '', key = ''): PlaceItem => ({ ref: `places/${slug}.json`, name, key, parent: parent && `places/${parent}.json` });

describe('buildPlaceTree', () => {
  const places = [
    place('k2', 'Lager', 'anker', 'K2'),
    place('silberhafen', 'Silberhafen'),
    place('anker', 'Zum Goldenen Anker', 'silberhafen'),
    place('k1', 'Weinkeller', 'anker', 'K1'),
    place('nordwald', 'Nordwald'),
  ];

  it('schachtelt Orte, sortiert nach Schlüssel und hängt Karten und Encounter an', () => {
    const tree = buildPlaceTree(
      places,
      [{ ref: 'maps/keller.json', name: 'Keller', place: 'places/anker.json' }],
      [{ ref: 'encounters/ratten.json', name: 'Ratten', place: 'places/k1.json' }, { ref: 'encounters/moewe.json', name: 'Möwe', place: '' }],
    );
    expect(tree.map((n) => n.place.name)).toEqual(['Nordwald', 'Silberhafen']);
    const anker = tree[1].children[0];
    expect(anker.maps.map((m) => m.name)).toEqual(['Keller']);
    expect(anker.children.map((n) => n.place.key)).toEqual(['K1', 'K2']);
    expect(anker.children[0].encounters.map((e) => e.name)).toEqual(['Ratten']);
  });

  it('stellt Orte mit fehlendem Elternort oder Kreis nach oben', () => {
    const tree = buildPlaceTree([place('a', 'A', 'b'), place('b', 'B', 'a'), place('c', 'C', 'weg')], [], []);
    expect(tree.map((n) => n.place.name).sort()).toEqual(['A', 'B', 'C']);
  });

  it('kennt, was an keinem Ort hängt, und was als Elternort ausscheidet', () => {
    expect(unattached([{ ref: 'x', name: 'X', place: 'places/weg.json' }, { ref: 'y', name: 'Y', place: 'places/k1.json' }], places).map((i) => i.ref)).toEqual(['x']);
    expect([...descendants('places/silberhafen.json', places)].sort()).toEqual(['places/anker.json', 'places/k1.json', 'places/k2.json', 'places/silberhafen.json']);
  });
});
