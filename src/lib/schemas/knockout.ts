/** Wie oft und warum Charaktere K.O. gingen (`campaigns/<slug>/knockouts.json`). */
import { z } from 'zod';

export const sharedKnockoutSchema = z.object({
  id: z.string(),
  character: z.string().describe('UID des Charakters.'),
  name: z.string().describe('Name des Charakters beim Eintragen.'),
  session: z.string().default('').describe('Dateiname der Session ohne `.md`; leer = unbekannt.'),
  at: z.string().default('').describe('Zeitpunkt (ISO 8601); leer = nachgetragen.'),
  cause: z.string().default('').describe('Wer oder was den Charakter umgehauen hat; leer = unbekannt.'),
});
export type SharedKnockout = z.infer<typeof sharedKnockoutSchema>;

export const knockoutSchema = sharedKnockoutSchema.extend({
  causeHidden: z.boolean().default(false).describe('Die Spieler sehen das K.O., aber nicht den Grund.'),
});
export type Knockout = z.infer<typeof knockoutSchema>;

export const knockoutsFileSchema = z.object({ knockouts: z.array(knockoutSchema).default([]).describe('In der Reihenfolge des Eintragens.') });
