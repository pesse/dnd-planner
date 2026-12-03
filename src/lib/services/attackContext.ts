/** Was die Angriffsrechnung von außen braucht, und die Form ihrer Herleitung. */
import type { AbilityScores } from '../schemas/abilities';
import type { DeclaredAttackEffects } from '../domain/derived/attackEffects';
import type { SpellAttack } from '../schemas/spellAttack';

export interface AttackCalcContext {
  /** Alle sechs: ein Merkmal kann CHA statt STÄ/GES zählen lassen (Pakt der Klinge). */
  mods: AbilityScores;
  proficiencyBonus: number;
  /** Fehlt, solange Merkmale und Inventar nicht aufgelöst sind — dann zählt nur, was am Angriff steht. */
  declared?: DeclaredAttackEffects;
  /** Fehlt, solange die Zauberbibliothek nicht geladen ist — dann stehen die gespeicherten Werte. */
  spells?: SpellAttackContext;
}

export interface AttackPart {
  labelDe: string;
  value: number;
}

export interface AttackParts {
  parts: AttackPart[];
  notes: string[];
}

export interface SpellAttackSource {
  level: number;
  attack: SpellAttack;
}

export interface SpellAttackContext {
  spellOf: (key: string) => SpellAttackSource | undefined;
  characterLevel: number;
}
