/**
 * Die Bibliotheksdaten, gegen die Regelfunktionen rechnen. Geladen wird außerhalb des
 * Regelkerns und vollständig — dieselben Eingaben ergeben so dasselbe Ergebnis, egal was
 * vorher geöffnet wurde.
 */
import type { ClassProgression } from '../schemas/classProgression';
import type { Species } from '../schemas/species';
import type { Background } from '../schemas/background';
import type { FeatEntry } from './feats';
import type { ItemIndex } from './items';
import type { SpellInfo } from './spells';

export interface RulesContext {
  /** Klassen und Subklassen nach Key. */
  classes: ReadonlyMap<string, ClassProgression>;
  /** Klassendateien mit Key, die am Schema scheitern — sie fehlen in `classes` und werden gemeldet, statt still zu verschwinden. */
  rejectedClasses: readonly RejectedClass[];
  species: ReadonlyMap<string, Species>;
  backgrounds: ReadonlyMap<string, Background>;
  feats: readonly FeatEntry[];
  items: ItemIndex;
  spells: readonly SpellInfo[];
}

export interface RejectedClass {
  key: string;
  name: string;
  subclassOf?: string;
  path: string;
  reason: string;
}

export const classOf = (ctx: Pick<RulesContext, 'classes'>, key: string | undefined): ClassProgression | null =>
  (key && ctx.classes.get(key)) || null;
