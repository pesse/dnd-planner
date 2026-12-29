/** Was am Tisch passiert ist (`campaigns/<slug>/chronicle.json`): freie Einträge, keine Flags. */
import { z } from 'zod';
import { entryKindField } from './contribution';
import { audienceField } from './sharing';

export const chronicleEntrySchema = z.object({
  id: z.string(),
  session: z.string().default('').describe('Dateiname der Session ohne `.md`, an der es geschah; leer = keiner Session zugeordnet.'),
  at: z.string().describe('Zeitpunkt des Eintrags (ISO 8601).'),
  text: z.string().describe('Freier Text in Markdown, ein Satz oder mehrere Absätze.'),
  links: z
    .array(z.string())
    .default([])
    .describe('Betroffene Einträge der Kampagne, relativ zu ihrem Ordner (`places/k3-thronsaal.json`, `npcs/bavlorna.json`).'),
  shared: z.boolean().default(false).describe('Steht im Spieler-Journal; verknüpfte Orte gelten dann als besucht.'),
  audience: audienceField(),
  kind: entryKindField(),
  author: z.string().default('').describe('Spieler oder Charakter, der den Eintrag beigetragen hat; leer = Spielleitung.'),
  editedBy: z.string().default('').describe('Chronist, der den Eintrag zuletzt geändert hat.'),
  image: z.string().default('').describe('Dateiname im Ordner `chronicle-images/` der Kampagne; leer = kein Bild.'),
});

export const chronicleSchema = z.object({
  entries: z.array(chronicleEntrySchema).default([]).describe('Älteste zuerst.'),
});

export type ChronicleEntry = z.infer<typeof chronicleEntrySchema>;
export type Chronicle = z.infer<typeof chronicleSchema>;
