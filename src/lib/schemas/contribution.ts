/** Beiträge der Spieler zur Chronik: was sie senden, wer ohne Prüfung schreiben darf und wie die SL entschied. */
import { z } from 'zod';
import { memberKnockoutsSchema } from './knockout';
import { sharedImageSchema } from './sharedImage';

export const ENTRY_KINDS = ['event', 'summary'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const entryKindField = () =>
  z.enum(ENTRY_KINDS).default('event').describe('Einzelnes Ereignis (event) oder die Zusammenfassung der Session (summary).');

export const contributionSchema = z.object({
  id: z.string().describe('ID des Chronik-Eintrags, der daraus entsteht oder den der Beitrag ändert.'),
  updatedAt: z.string().describe('Stand des Beitrags (ISO 8601); ein neuerer Stand braucht eine neue Entscheidung.'),
  kind: entryKindField(),
  session: z.string().default(''),
  at: z.string().describe('Zeitpunkt des Eintrags (ISO 8601).'),
  author: z.string().default('').describe('Spielername, ersatzweise Charaktername.'),
  text: z.string(),
  base: z.string().nullable().default(null).describe('Text des Journal-Eintrags, auf dem die Änderung aufsetzt; null = neuer Eintrag.'),
  image: sharedImageSchema.nullable().optional().describe('Neues Bild; null = Bild entfernen, fehlend = Bild unverändert.'),
});
export type Contribution = z.infer<typeof contributionSchema>;

export const chroniclerSchema = z.object({
  memberId: z.string(),
  session: z.string().default('').describe('Session, für die die Ernennung gilt; leer = bis auf Widerruf.'),
});
export type Chronicler = z.infer<typeof chroniclerSchema>;

export const contributionDecisionSchema = z.object({
  id: z.string(),
  updatedAt: z.string().describe('Der entschiedene Stand des Beitrags.'),
  state: z.enum(['accepted', 'rejected']),
});
export type ContributionDecision = z.infer<typeof contributionDecisionSchema>;

/** Am Kampagnenordner der Spielleitung (`contributions.json`). */
export const contributionStateSchema = z.object({
  chroniclers: z.array(chroniclerSchema).default([]),
  inbox: z.array(z.object({ memberId: z.string(), contribution: contributionSchema })).default([]),
  decisions: z
    .array(contributionDecisionSchema.extend({ text: z.string().describe('Eingereichter Text; daran zeigt sich, ob die SL den Eintrag seither geändert hat.') }))
    .default([]),
});
export type ContributionState = z.infer<typeof contributionStateSchema>;

/** Am beigetretenen Kampagnenordner eines Spielers (`own-contributions.json`). */
export const ownContributionsSchema = z.object({
  author: z.string().default('').describe('Zuletzt gewählter Verfasser.'),
  items: z.array(contributionSchema.extend({ sentVersion: z.string().default('').describe('`updatedAt` des zuletzt gesendeten Stands; leer = nie gesendet.') })).default([]),
});
export type OwnContributions = z.infer<typeof ownContributionsSchema>;
export type OwnContribution = OwnContributions['items'][number];

/** Lokale Kopie der gesendeten Beiträge der ernannten Chronisten (`chroniclers.json`). */
export const memberContributionsSchema = z.object({
  members: z.array(z.object({ memberId: z.string(), contributions: z.array(contributionSchema) })).default([]),
  knockouts: z.array(memberKnockoutsSchema).default([]),
});
export type MemberContributions = z.infer<typeof memberContributionsSchema>['members'];
