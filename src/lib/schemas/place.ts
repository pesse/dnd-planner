/** Ein Ort der Kampagne: Bereich, Raum, Siedlung oder Landmarke, mit Schlüssel wie im Abenteuerbuch. */
import { z } from 'zod';

export const placeSchema = z.object({
  name: z.string(),
  key: z.string().default('').describe('Schlüssel wie auf der Karte, z. B. „P14a“; leer ohne Schlüssel.'),
  parent: z.string().default('').describe('Übergeordneter Ort, relativ zur Kampagne (`places/<datei>.json`); leer = oberste Ebene.'),
  readAloud: z.string().default('').describe('Markdown zum Vorlesen.'),
  notes: z.string().default('').describe('Markdown, nur für die Spielleitung.'),
  creatures: z.string().default('').describe('Markdown: wer hier ist, mit Werten oder Verweisen.'),
  features: z.string().default('').describe('Markdown: Objekte, Rätsel, Fallen.'),
  treasure: z.string().default('').describe('Markdown.'),
  hints: z.array(z.string()).default([]).describe('Hinweise aus der Vorlage („Falls …“); die Spielleitung entscheidet, ob sie gelten.'),
});

export type Place = z.infer<typeof placeSchema>;

/** Die Markdown-Abschnitte in der Reihenfolge des Ortsblatts. */
export const PLACE_SECTIONS = [
  { field: 'readAloud', label: 'Vorlesetext' },
  { field: 'notes', label: 'Notizen' },
  { field: 'creatures', label: 'Kreaturen' },
  { field: 'features', label: 'Objekte, Rätsel, Fallen' },
  { field: 'treasure', label: 'Schatz' },
] as const satisfies readonly { field: keyof Place; label: string }[];

export type PlaceSectionField = (typeof PLACE_SECTIONS)[number]['field'];

export const placeTitle = (place: Pick<Place, 'name' | 'key'>): string =>
  place.key.trim() ? `${place.key.trim()} · ${place.name}` : place.name;
