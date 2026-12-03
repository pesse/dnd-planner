/** Tabellen-Übersicht einer Bibliothek: Zeilen, Spalten und der Gruppenfilter aus der Seitenleiste. */
import type { FileEntry } from '../../schemas/types';
import { includingSources, sourceLabel } from '../sourceRegistry';

export const CATALOG_KINDS = [
  'monster', 'item', 'feat', 'spell-school', 'spell-level', 'character', 'class', 'species', 'background', 'trap', 'rule',
] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];

export type CatalogLayout = 'table' | 'gallery';

export interface CatalogCell {
  text: string;
  /** Fehlt er, sortiert die Spalte nach `text`. */
  sort?: string | number;
  color?: string;
  /** Der ungekürzte Wert, wenn `text` ihn abkürzt. */
  title?: string;
}

export interface CatalogColumn {
  label: string;
  numeric?: boolean;
  /** Für Symbol-Spalten (Haken). */
  center?: boolean;
  /** Lange Werte (Eigenschaftslisten) dürfen umbrechen. */
  wrap?: boolean;
  /** `color` füllt den Hintergrund statt die Schrift. */
  badge?: boolean;
  /** Tooltip des Spaltenkopfs, wenn `label` abkürzt. */
  title?: string;
}

export interface CatalogRow {
  path: string;
  /** Nur bei Charakteren, deren Identität ihr Ordner ist. */
  dirPath?: string;
  /** Name des Eintrags in `activeFile` (Dateiname ohne Endung). */
  entryName: string;
  name: string;
  /** Englischer Name o.ä., den die Suche zusätzlich trifft. */
  altName?: string;
  group: string;
  icon: string | null;
  /** Kleine Fassung von `icon` für die Tabelle (`ArtSize`). */
  thumb?: string | null;
  iconColor: string;
  /** Stimmungsbilder oder Porträt; die Galerie zieht sie `icon` vor, das erste füllt die Kachel. */
  art?: string[];
  /** Markdown, das beim Überfahren der Zeile schwebt. */
  tip?: string;
  /** Alle Spalten des Katalogs, auch die das aktuelle Set nicht zeigt. */
  cells: Record<string, CatalogCell>;
  /**
   * Ein Eintrag je `CatalogSpec.facets`; ohne Wert bleibt die Zeile bei gesetztem Filter draußen.
   * Eine Liste trifft jeden ihrer Werte (ein Zauber mehrerer Klassen).
   */
  facets: Record<string, CatalogFacetValue | CatalogFacetValue[] | undefined>;
}

export interface CatalogFacetValue {
  id: string;
  label: string;
  /** Fehlt sie, ordnet das Label. */
  order?: number;
  /** Die Zeile trifft den Wert nur über einen Verweis; das ist ihre eigene Herkunft. */
  via?: string;
}

export interface CatalogFacet {
  label: string;
  multi?: boolean;
}

export interface CatalogGroup {
  id: string;
  label: string;
}

export interface CatalogSpec {
  kind: CatalogKind;
  type: FileEntry['type'];
  label: string;
  /** Benennt den Gruppenfilter („Typ", „Kategorie"). */
  groupLabel: string;
  /** `icon` ist ein Hochformat-Bild statt eines freigestellten Symbols. */
  portraits?: boolean;
  /** Ohne Bilder: keine Symbolspalte, keine Galerie. */
  textOnly?: boolean;
  columns: Record<string, CatalogColumn>;
  /** `''` ist das Set ohne Filter und zugleich der Fallback jeder Gruppe ohne eigenes. */
  columnSets: { '': string[] } & Record<string, string[]>;
  /** Zusatzfilter neben der Gruppe. */
  facets: Record<string, CatalogFacet>;
  /**
   * Dieselben Zeilen nach anderen Achsen gruppiert, in Umschalter-Reihenfolge. `facet` ist in
   * jeder Ansicht die Facette, deren Werte die Gruppen der anderen sind — beim Wechsel tauschen
   * Gruppe und Facette die Rollen.
   */
  views?: { kinds: CatalogKind[]; facet: string };
  defaultLayout?: CatalogLayout;
  load: () => Promise<{ rows: CatalogRow[]; groups: CatalogGroup[] }>;
  invalidate: () => void;
}

/** Was die Tabelle über Gruppe und Ansicht hinaus einschränkt und ordnet. */
export interface CatalogFilters {
  /** Facette → gewählte Werte, von denen einer passen muss; fehlt der Schlüssel, filtert sie nicht. */
  facets: Record<string, string[]>;
  search: string;
  /** Spalten-ID oder `name`. */
  sortCol: string;
  sortAsc: boolean;
  layout: CatalogLayout;
}

export const byLabel = (a: CatalogGroup, b: CatalogGroup) => a.label.localeCompare(b.label, 'de');

export const SOURCE_FACET: CatalogFacet = { label: 'Quelle', multi: true };

export const sourceFacet = (source: string | undefined): CatalogFacetValue =>
  ({ id: source ?? '', label: sourceLabel(source) || 'Ohne Angabe' });

/** Die eigene Herkunft und die Bücher, die den Eintrag `key` ebenfalls verwenden. */
export function sourceFacets(source: string | undefined, key: string | undefined): CatalogFacetValue[] {
  const own = sourceFacet(source);
  return [own, ...includingSources(key).filter((s) => s !== own.id).map((s) => ({ ...sourceFacet(s), via: own.label }))];
}

/** Die eigene Herkunft, wenn die Zeile einen gewählten Wert nur über einen Verweis trifft. */
export function crossRefNote(row: CatalogRow, facets: Record<string, string[]>): string | undefined {
  for (const [facet, chosen] of Object.entries(facets)) {
    const hits = facetValues(row, facet).filter((v) => chosen.includes(v.id));
    if (hits.length && hits.every((v) => v.via)) return hits[0].via;
  }
  return undefined;
}

export function facetValues(row: CatalogRow, facet: string): CatalogFacetValue[] {
  const value = row.facets[facet];
  return Array.isArray(value) ? value : value ? [value] : [];
}

/** Die Werte einer Facette über `rows`, in Anzeige-Reihenfolge. */
export function facetOptions(rows: CatalogRow[], facet: string): CatalogFacetValue[] {
  const byId = new Map<string, CatalogFacetValue>();
  for (const row of rows) {
    for (const { id, label, order } of facetValues(row, facet)) byId.set(id, { id, label, order });
  }
  return [...byId.values()].sort((a, b) =>
    (a.order ?? 0) - (b.order ?? 0) || a.label.localeCompare(b.label, 'de'));
}

export function columnsFor(spec: CatalogSpec, group: string): string[] {
  return spec.columnSets[group] ?? spec.columnSets[''];
}

const PREFIX = 'catalog:';

/** Der Filter steckt im Pfad, damit Zurück/Vor zwischen zwei Filtern unterscheidet. */
export function catalogEntry(kind: CatalogKind, label: string, group?: CatalogGroup): FileEntry {
  return {
    type: 'catalog',
    name: group ? `${label} · ${group.label}` : label,
    path: `${PREFIX}${kind}${group ? `/${group.id}` : ''}`,
  };
}

export function parseCatalogPath(path: string): { kind: CatalogKind; group: string } | null {
  if (!path.startsWith(PREFIX)) return null;
  const [kind, group = ''] = path.slice(PREFIX.length).split('/');
  return (CATALOG_KINDS as readonly string[]).includes(kind) ? { kind: kind as CatalogKind, group } : null;
}
