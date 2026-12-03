/** Die Daten, aus denen alle Seiten des Charakterbogens rendern. */
import type { ArmorClassForm } from '$lib/services/armorClass';
import type { Character } from '$lib/schemas/characterSchema';
import type { ResolvedCharacterFeatures } from '$lib/services/characterFeatures';
import type { GroupedSpellcasting } from '$lib/services/spellcasting/grouped';
import type { MasteryOffer } from '$lib/services/weaponMastery';
import type { OptionPoolOffer } from '$lib/services/declaration/optionPool';
import type { ClassValues } from '$lib/services/classValues';
import type { ResolvedResource } from '$lib/services/resources/resolve';
import type { AttackFootnote } from '$lib/services/attackEffects';
import type { CheckNote } from '$lib/services/abilityChecks';
import type { AbilityKey, AbilityScores } from '$lib/schemas/abilities';
import type { CharacterAura } from '$lib/services/auras';
import type { CharacterDefense } from '$lib/services/defenses';
import type { MovementLine } from '$lib/services/movement';
import {
  deathSaveAdvantage,
  type SavingThrowDerivation,
  type SavingThrowNote,
} from '$lib/services/savingThrows';
import type { CardItem } from './itemCards';
import type { EquipmentSlot } from '$lib/schemas/equipmentSlot';
import type { SlotFill } from '$lib/services/equipmentSlots';
import type { Item } from '$lib/schemas/types';
import type { AttackOrigin } from '$lib/services/attackOrigin';

export interface CharacterPrintData {
  character: Character;
  /** Wirksame Attributswerte, samt Gegenständen; `character.abilities` ist der Grundwert. */
  scores: AbilityScores;
  /** Bereits `data:`-URL; leer = kein Portrait. */
  portraitUrl: string;
  /** Dasselbe für das Bild des Gefährten. */
  companionImageUrl: string;
  /** Freitext des Details-Tabs, als Markdown. */
  freetext: string;
  attacks: PrintAttack[];
  saves: Record<AbilityKey, SavingThrowDerivation>;
  saveNotes: SavingThrowNote[];
  acForms: ArmorClassForm[];
  /** „+2 gegen Fernkampf" — zählt nicht in die RK. */
  acSituational: string[];
  initiativeAdvantage: boolean;
  deathSaveAdvantage: boolean;
  attackNotes: AttackFootnote[];
  /** Bogen-Schlüssel der Fertigkeiten mit Vorteil ohne Bedingung. */
  skillAdvantage: string[];
  skillNotes: CheckNote[];
  auras: CharacterAura[];
  defenses: CharacterDefense[];
  movement: MovementLine[];
  features: ResolvedCharacterFeatures;
  grouped: GroupedSpellcasting;
  mastery: MasteryOffer;
  pools: OptionPoolOffer[];
  /** Vorräte mit Maximum — Einsätze, Punkte, Zauberplätze. */
  resources: ResolvedResource[];
  /** Die skalierenden Spalten daneben: Rauschschaden, Hinterhältiger Angriff, Kampfkunst. */
  values: ClassValues[];
  /** Die im Inventar für eine Karte angehakten Gegenstände. */
  cardItems: CardItem[];
  /** null = nichts angelegt. */
  figure: PrintFigure | null;
  /** Die im Bilder-Reiter zum Druck markierten Bilder. */
  images: PrintImage[];
  /**
   * Fertige Kartenseiten. Leer, bis der Dialog sie anfordert: die Karten messen ihren Text im
   * DOM aus (`spellCards.ts`, `itemCards.ts`), und das darf nicht bei jedem Öffnen der
   * Vorschau laufen.
   */
  spellCards: string;
  itemCards: string;
}

export interface PrintImage {
  url: string;
  label: string;
}

export interface PrintFigure {
  dollUrl: string;
  fills: Map<EquipmentSlot, SlotFill>;
  /** Item-Bilder, die es gibt; für die übrigen steht der Anfangsbuchstabe. */
  art: Set<string>;
  quips: Map<EquipmentSlot, string>;
  /** Bibliothekspfad → Eintrag; fehlt die Datei, steht nur der Name. */
  items: Map<string, Item>;
}

export interface PrintAttack {
  origin: AttackOrigin | null;
  name: string;
  bonus: string;
  damage: string;
  type: string;
  range: string;
  note: string;
  /** Was nur diese Waffe kann (`self`), als Zeilen unter dem Namen. */
  effects: AttackFootnote[];
}
