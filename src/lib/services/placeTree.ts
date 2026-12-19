/** Die Orte einer Kampagne als Baum, mit den Karten und Encountern, die an ihnen hängen. */
import { comparePlaces } from './places';

export interface TreeItem {
  /** Relativ zur Kampagne, z. B. `places/k1-weinkeller.json`. */
  ref: string;
  name: string;
}

export interface PlaceItem extends TreeItem {
  key: string;
  parent: string;
}

export interface AttachedItem extends TreeItem {
  place: string;
}

export interface PlaceNode {
  place: PlaceItem;
  maps: TreeItem[];
  encounters: TreeItem[];
  children: PlaceNode[];
}

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const byName = (a: TreeItem, b: TreeItem) => collator.compare(a.name, b.name);

/** Hat der Elternverweis kein Ziel oder einen Kreis, steht der Ort oben. */
function effectiveParent(place: PlaceItem, byRef: Map<string, PlaceItem>): string {
  const seen = new Set([place.ref]);
  let current = place.parent;
  while (current) {
    const next = byRef.get(current);
    if (!next || seen.has(current)) return '';
    seen.add(current);
    current = next.parent;
  }
  return place.parent;
}

export function buildPlaceTree(places: PlaceItem[], maps: AttachedItem[], encounters: AttachedItem[]): PlaceNode[] {
  const byRef = new Map(places.map((p) => [p.ref, p]));
  const nodes = new Map<string, PlaceNode>(places.map((p) => [p.ref, { place: p, maps: [], encounters: [], children: [] }]));
  const roots: PlaceNode[] = [];
  for (const place of [...places].sort(comparePlaces)) {
    const parent = effectiveParent(place, byRef);
    (parent ? nodes.get(parent)!.children : roots).push(nodes.get(place.ref)!);
  }
  for (const m of maps) nodes.get(m.place)?.maps.push({ ref: m.ref, name: m.name });
  for (const e of encounters) nodes.get(e.place)?.encounters.push({ ref: e.ref, name: e.name });
  for (const node of nodes.values()) {
    node.maps.sort(byName);
    node.encounters.sort(byName);
  }
  return roots;
}

/** Karten und Encounter, die an keinem bekannten Ort hängen. */
export const unattached = <T extends AttachedItem>(items: T[], places: PlaceItem[]): T[] => {
  const refs = new Set(places.map((p) => p.ref));
  return items.filter((i) => !refs.has(i.place));
};

/** Ein Ort und alles darunter: kommt als Elternort nicht in Frage. */
export function descendants(ref: string, places: PlaceItem[]): Set<string> {
  const out = new Set([ref]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of places) if (!out.has(p.ref) && out.has(p.parent)) { out.add(p.ref); grew = true; }
  }
  return out;
}
