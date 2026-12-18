/**
 * Ein offener Faden der Kampagne (`campaigns/<slug>/threads/<slug>.json`): ein Versprechen, ein Plan
 * eines Gegners, eine Frist, ein Fluch. Er endet, wie es am Tisch passiert.
 */
import { z } from 'zod';
import { audienceField, visibilityField } from './sharing';

export const THREAD_STATUSES = ['open', 'fulfilled', 'broken', 'dropped'] as const;

export const THREAD_STATUS_LABEL: Record<(typeof THREAD_STATUSES)[number], string> = {
  open: 'offen',
  fulfilled: 'erfüllt',
  broken: 'gebrochen',
  dropped: 'verworfen',
};

export const clockSchema = z.object({
  segments: z.number().int().min(2).max(12).describe('Felder der Uhr, meist 4, 6 oder 8.'),
  filled: z.number().int().min(0).describe('Gefüllte Felder; die Spielleitung füllt sie nach Gefühl.'),
});

export const threadSchema = z.object({
  name: z.string().describe('Der Faden in einem Satz.'),
  text: z.string().default('').describe('Mehr dazu, frei in Markdown.'),
  status: z.enum(THREAD_STATUSES).default('open'),
  deadline: z.string().default('').describe('Frist in eigenen Worten („bis Vollmond“, „Session 5“); leer ohne Frist.'),
  clock: clockSchema.nullable().default(null).describe('Uhr, die sich füllt, bis etwas geschieht; null ohne Uhr.'),
  links: z.array(z.string()).default([]).describe('Betroffene Orte und NSCs, relativ zur Kampagne wie in der Chronik.'),
  visibility: visibilityField().describe('players: Name, Stand und Frist stehen im Spieler-Journal.'),
  audience: audienceField(),
});

export type Thread = z.infer<typeof threadSchema>;
export type ThreadStatus = Thread['status'];
export type Clock = z.infer<typeof clockSchema>;

export const isOpen = (t: Pick<Thread, 'status'>): boolean => t.status === 'open';

/** Füllt um `delta` Felder, begrenzt auf die Uhr. */
export const turnClock = (clock: Clock, delta: number): Clock => ({ ...clock, filled: Math.max(0, Math.min(clock.segments, clock.filled + delta)) });
