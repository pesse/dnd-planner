/**
 * Der Bibliotheks-Linter: wie viele Merkmale sind DEKLARIERT? Trägt die Unterscheidung
 * `grants` FEHLT (nie angesehen, läuft über die KI-Kette) gegen `grants: {}` (geprüft,
 * gewährt nichts) — `isRedacted` fragt nach der ANWESENHEIT, `hasDeclaredMechanics` nach Inhalt.
 */
import { GRANT_KEYS, type GrantFields } from '../domain/declaredFeature';
import { isEmptyFeatureGrant } from '../domain/declaration/grants';

/**
 * Der Ausschnitt, den Klassenmerkmal, Speziesmerkmal und Talent teilen — strukturell statt
 * als Union, damit derselbe Zähler für alle drei Artefakttypen gilt.
 */
export type DeclarableFeature = GrantFields;

export interface DeclarationCoverage {
  total: number;
  /** Mindestens eine der Deklarationen ist gesetzt — auch leer. */
  redacted: number;
  withMechanics: number;
  undeclared: number;
}


/** Angesehen und entschieden — unabhängig davon, ob dabei Mechanik herauskam. */
export const isRedacted = (f: DeclarableFeature): boolean => GRANT_KEYS.some((k) => f[k] !== undefined);

/** Trägt deterministisch anwendbare Mechanik oder eine deklarierte Wahl. */
export const hasDeclaredMechanics = (f: DeclarableFeature): boolean =>
  GRANT_KEYS.some((k) => f[k] !== undefined && (k !== 'grants' || !isEmptyFeatureGrant(f.grants!)));

export function declarationCoverage(features: readonly DeclarableFeature[]): DeclarationCoverage {
  const redactedList = features.filter(isRedacted);
  return {
    total: features.length,
    redacted: redactedList.length,
    withMechanics: features.filter(hasDeclaredMechanics).length,
    undeclared: features.length - redactedList.length,
  };
}

export interface CoverageBadge {
  text: string;
  title: string;
  tone: 'open' | 'done';
}

/** Bei genau einem Merkmal (ein Talent) ein Ja/Nein — „1 von 1" wäre nur Rauschen. */
export function coverageBadge(c: DeclarationCoverage): CoverageBadge {
  const title = `${c.withMechanics} mit Mechanik · ${c.redacted - c.withMechanics} geprüft ohne Wirkung · ${c.undeclared} undeklariert`;
  if (c.total === 1) {
    return c.undeclared ? { text: 'Undeklariert', title, tone: 'open' } : { text: 'Deklariert', title, tone: 'done' };
  }
  if (c.undeclared) {
    return { text: `${c.undeclared} von ${c.total} Merkmalen undeklariert`, title, tone: 'open' };
  }
  return { text: `Alle ${c.total} Merkmale deklariert`, title, tone: 'done' };
}
