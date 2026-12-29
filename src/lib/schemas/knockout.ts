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

/** Was ein Chronist sendet: ein neues K.O., ein anderer Grund oder eine Löschung. */
export const knockoutChangeSchema = sharedKnockoutSchema.extend({
  updatedAt: z.string().describe('Stand der Änderung (ISO 8601).'),
  base: z.string().nullable().default(null).describe('Veröffentlichter Grund, auf dem die Änderung aufsetzt; null = noch nicht veröffentlicht.'),
  removed: z.boolean().default(false),
});
export type KnockoutChange = z.infer<typeof knockoutChangeSchema>;

export const memberKnockoutsSchema = z.object({ memberId: z.string(), changes: z.array(knockoutChangeSchema) });
export type MemberKnockouts = z.infer<typeof memberKnockoutsSchema>[];

export const appliedKnockoutSchema = z.object({
  id: z.string(),
  updatedAt: z.string().describe('Der zuletzt verarbeitete Stand der Änderung.'),
  cause: z.string().describe('Der eingereichte Grund; daran zeigt sich, ob die SL ihn seither geändert hat.'),
});
export type AppliedKnockout = z.infer<typeof appliedKnockoutSchema>;

export const knockoutsFileSchema = z.object({
  knockouts: z.array(knockoutSchema).default([]).describe('In der Reihenfolge des Eintragens.'),
  applied: z.array(appliedKnockoutSchema).default([]).describe('Verarbeitete Änderungen der Chronisten.'),
});
export type KnockoutsFile = z.infer<typeof knockoutsFileSchema>;
