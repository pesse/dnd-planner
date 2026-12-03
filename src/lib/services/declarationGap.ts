/**
 * Der Lückenmelder: Prosa kündigt eine Mechanik an, für die keine Deklaration steht. Reine
 * WARNUNG, kein Parser — seit Wahlen und Zaubergewährung ausschließlich aus der Bibliothek
 * kommen, fiele so ein Merkmal sonst STILL aus; die KI schreibt ihm nur noch eine Bogenzeile.
 * Vorbild ist `DeclaredSpells.unreadable`: laut melden statt still verlieren.
 */
import type { DeclarableFeature } from './declarationCoverage';
import { ownsSheetLine } from '../domain/declaredFeature';

export type DeclarationGapKind = 'spells' | 'resource' | 'ability' | 'choice';

export interface DeclarationGap {
  /** Deutscher Anzeigename, falls vorhanden — die Meldung liest ein Mensch. */
  name: string;
  kind: DeclarationGapKind;
}

/** Erfüllt jedes Merkmal der drei Bibliothekstypen; `desc` ist ENGLISCH, wie die Signale. */
export interface GapCandidate extends DeclarableFeature {
  name: string;
  nameDe?: string;
  desc?: string;
  aiInterpretsRest?: boolean;
  sheetNoteDe?: string;
}

/**
 * Über `DeclarationGapKind` total: eine neue Signal-Art ohne Gegenprüfung wäre wieder ein
 * stiller Verlust. `declared` fragt nach ANWESENHEIT, nicht nach Inhalt — `{}` und `[]` heißen
 * „geprüft, gewährt nichts" und sind damit keine Lücke.
 */
const GAP_RULES: {
  [K in DeclarationGapKind]: { signal: RegExp; declared: (f: DeclarableFeature) => boolean };
} = {
  spells: {
    // Gewährt, nicht erwähnt: „Add your Wisdom modifier to … any Cleric cantrip" ist keine Lücke.
    signal: /\byou (?:always have|know|learn) (?:the|a|an|one|two|three)\b[^.]*?\b(?:spells?|cantrips?)\b|\bcantrips? of your choice\b/i,
    declared: (f) => f.grantsSpells !== undefined || f.grantsCasting !== undefined,
  },
  resource: {
    // Die einmal-pro-Rast-Formel („you can't use it again until you finish a Long Rest") nennt
    // keine Zahl — sie ist trotzdem ein Vorrat mit Maximum 1. „Hit Points equal to" ist Heilung.
    signal:
      /\bexpended uses?\b|\bnumber of (?:times|uses)\b|\bcan[’']t (?:use|do) (?:it|this|so)\b[^.]*\bagain until\b|\bpool of\b|\b(?!hit\b)\w+ points equal to\b/i,
    declared: (f) => f.grantsResource !== undefined || f.grantsCasting !== undefined,
  },
  ability: {
    signal: /\bincrease (?:your|one) [^.]*\bscore\b/i,
    declared: (f) => f.grants !== undefined || f.grantsChoice !== undefined,
  },
  choice: {
    signal: /\bchoose\b|\bof your choice\b|\bexpertise\b/i,
    // Auch Zauberwahl (`grantsCasting`), offene Fertigkeitswahl (`skills.choose`) und
    // Unterklassenwahl (`grantsSubclass`) stellt der Flow.
    declared: (f) =>
      f.grantsChoice !== undefined || f.grantsCasting !== undefined || f.grantsSubclass !== undefined
      || (f.grants?.proficiencies.skills.choose ?? 0) > 0,
  },
};

/** Alle offenen Arten eines Merkmals, in Regel-Reihenfolge — für den Linter, nicht die Anzeige. */
export function declarationGapKinds(f: GapCandidate): DeclarationGapKind[] {
  const desc = f.desc ?? '';
  // Eine eigene Bogenzeile heißt ausdrücklich „die Prosa bekommt eine Zeile, sonst nichts" —
  // das ist eine Entscheidung, keine Lücke.
  if (!desc.trim() || ownsSheetLine(f)) return [];
  return (Object.keys(GAP_RULES) as DeclarationGapKind[]).filter(
    (k) => GAP_RULES[k].signal.test(desc) && !GAP_RULES[k].declared(f),
  );
}

/**
 * EINE Meldung je Merkmal, die der ersten passenden Regel: die Zeile schickt zum Editor, und
 * dort steht das ganze Merkmal — zwei Zeilen darüber lasen sich wie zwei Probleme („Increase one
 * ability score of your choice" trifft `ability` und `choice`).
 */
export function declarationGaps(features: readonly GapCandidate[]): DeclarationGap[] {
  const out: DeclarationGap[] = [];
  // Dasselbe Merkmal erreicht den Flow aus mehreren Richtungen — ohne Guard doppelt gemeldet.
  const seen = new Set<string>();
  for (const f of features) {
    const name = f.nameDe || f.name;
    if (seen.has(name)) continue;
    const [kind] = declarationGapKinds(f);
    if (!kind) continue;
    seen.add(name);
    out.push({ name, kind });
  }
  return out;
}

const GAP_TEXT: Record<DeclarationGapKind, string> = {
  spells: 'kündigt in seiner Regelprosa Zauber an, die die Bibliothek nicht deklariert',
  resource: 'zählt in seiner Regelprosa Anwendungen, für die kein Vorrat deklariert ist',
  ability: 'erhöht ein Attribut, das die Bibliothek nicht deklariert — der Wert bleibt aus',
  choice: 'kündigt in seiner Regelprosa eine Wahl an, die die Bibliothek nicht deklariert',
};

/** Deutsch: die Zeile landet im Schritt-Log und im Klassenmerkmale-Feld. */
export const declarationGapLine = (g: DeclarationGap): string =>
  `„${g.name}" ${GAP_TEXT[g.kind]} — im Editor nachtragen.`;

/**
 * Alle Meldungen eines Merkmalsbestands. `unredacted` sind Merkmale, deren GEWÄHLTE Option
 * nichts gewährt (`unredactedChoiceFeatures`) — dort spannt die Antwort die Lücke auf, nicht
 * die Prosa, deshalb kommen sie als eigene Liste herein.
 */
export function declarationGapLines(
  features: readonly GapCandidate[],
  unredacted: readonly { name: string; nameDe?: string }[] = [],
): string[] {
  return [...new Set([
    ...declarationGaps(features).map(declarationGapLine),
    ...unredacted.map((f) => `„${f.nameDe || f.name}": die gewählte Option deklariert keine Wirkung — im Editor nachtragen.`),
  ])];
}
