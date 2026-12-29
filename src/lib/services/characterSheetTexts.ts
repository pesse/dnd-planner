/** Beschriftung und Reihenfolge der Textfelder des Bogens, für Karte und Druck; leere Zeilen fallen weg. */
import type { Character } from '../schemas/characterSchema';
import { formatClassLevel, formatSpecies } from '../schemas/classLevelText';

export type LabeledText = [label: string, text: string];

const filled = (rows: [string, string | undefined][]): LabeledText[] =>
  rows.map(([label, text]): LabeledText => [label, text?.trim() ?? '']).filter(([, text]) => text);

export const identityLines = (c: Character): LabeledText[] => filled([
  ['Klassen & Stufen', c.classLevel || formatClassLevel(c.classes ?? [])],
  ['Spieler*in', c.playerName],
  ['Hintergrund', c.background],
  ['Volk', c.race || formatSpecies(c.species)],
  ['Erfahrungspunkte', c.xp],
]);

const joined = (values: readonly string[] | undefined): string =>
  (values ?? []).map((v) => v?.trim()).filter(Boolean).join(', ');

export const proficiencyLists = (c: Character): LabeledText[] => filled([
  ['Sonstige Waffen', joined([...c.proficiencies.individualWeapons, c.proficiencies.otherWeapons])],
  ['Sprachen', joined(c.languages)],
  ['Werkzeuge & andere', joined(c.tools)],
]);

export const personalRows = (c: Character): LabeledText[] => filled([
  ['Alter', c.personal?.alter], ['Gesinnung', c.personal?.gesinnung],
  ['Glaube', c.personal?.glaube], ['Größe', c.personal?.sizeCat], ['Körpergröße', c.personal?.koerpergroesse],
  ['Gewicht', c.personal?.gewicht], ['Augen', c.personal?.augenfarbe], ['Haar', c.personal?.haarfarbe],
  ['Haut', c.personal?.hautfarbe], ['Lebensstil', c.personal?.lebensstil], ['Tägl. Kosten', c.personal?.taeglicheKosten],
]);

export const personalProse = (c: Character): LabeledText[] => filled([
  ['Aussehen', c.personal?.aussehen],
  ['Persönlichkeitsmerkmale', c.traits], ['Ideale', c.ideals],
  ['Bindungen', c.bonds], ['Makel', c.flaws],
]);
