/** Die Daten, aus denen alle Seiten des Charakterbogens rendern. */
import type { ResolvedCharacterFeatures } from '$lib/domain/derived/characterFeatures';
import type { CharacterSheetValues } from '$lib/services/characterSheetValues';
import type { CardItem } from './itemCards';
import type { EquipmentSlot } from '$lib/schemas/equipmentSlot';
import type { SlotFill } from '$lib/services/equipmentSlots';
import type { Item } from '$lib/schemas/types';

/** Die Werte des Bogens samt dem, was nur das Papier braucht. */
export interface CharacterPrintData extends CharacterSheetValues {
  /** Bereits `data:`-URL; leer = kein Portrait. */
  portraitUrl: string;
  /** Dasselbe für das Bild des Gefährten. */
  companionImageUrl: string;
  /** Freitext des Details-Tabs, als Markdown. */
  freetext: string;
  features: ResolvedCharacterFeatures;
  /** Wie viele Waffenarten wählbar sind; 0 = die Klasse kennt Waffenbeherrschung nicht. */
  masteryAllowance: number;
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
