/** Eingänge der Bogen-Projektion: Bibliotheks-Lookup und der Beitrag des Altbestands. */
import type { SpellInfo } from '$lib/libraries/spellLibrary';
import type { ResourceRef } from '$lib/schemas/resource';

export interface ProjectionLookup {
  /** `spell.key` → Bibliothekseintrag. */
  spell: (key: string) => SpellInfo | undefined;
  /** Anzeigename (deutsch oder englisch) → Bibliothekseintrag. */
  spellByName: (name: string) => SpellInfo | undefined;
  /** Klassen-Key → deutscher Klassenname. */
  className: (classKey: string) => string;
  /** `cast.resource` → Label des Vorrats; leer, wenn keiner deklariert ist. */
  resourceLabel: (ref: ResourceRef, featureKey: string) => string;
}

export interface SheetSourceRow {
  id: string;
  /** Entscheidet nur die Beschriftung der ersten Zelle. */
  kind: 'class' | 'feature';
  label: string;
  abilityDe: string;
  saveDC: number | null;
  attackBonus: number | null;
  /** Offene Attributwahl, deutsch. */
  abilityOptionsDe: string[];
}

/** Zauber, die keiner Quota zugeordnet sind (`manual.extra`, Altbestand). */
export interface LooseSpell {
  key: string;
  label: string;
  level: number;
  prepared: boolean;
}

/** Was `services/spellcasting/legacy.ts` bis Stufe 4 beisteuert. */
export interface LegacySheetInput {
  /** Greift nur, wenn keine aufgelöste Quelle ein Attribut trägt. */
  row: SheetSourceRow | null;
  spells: LooseSpell[];
}
