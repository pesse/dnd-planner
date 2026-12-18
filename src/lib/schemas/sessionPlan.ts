/** Was die Spielleitung für einen Abend bereitlegt; alles Verweise relativ zur Kampagne. */
import { z } from 'zod';

const refs = () => z.array(z.string()).default([]);

export const sessionPlanSchema = z.object({
  notes: z.string().default('').describe('Markdown: Einstieg, Erinnerungen, was heute anstehen könnte.'),
  places: refs().describe('`places/<datei>.json`'),
  npcs: refs().describe('`npcs/<datei>.json`'),
  encounters: refs().describe('`encounters/<datei>.json` oder `acts/<akt>/encounters/<datei>.json`'),
  handouts: refs().describe('`handouts/<datei>.json`'),
  threads: refs().describe('`threads/<datei>.json`'),
  maps: refs().describe('`maps/<datei>.json`'),
});

export type SessionPlan = z.infer<typeof sessionPlanSchema>;

export const PLAN_KINDS = [
  { kind: 'places', label: 'Orte' },
  { kind: 'npcs', label: 'Figuren' },
  { kind: 'encounters', label: 'Encounter' },
  { kind: 'threads', label: 'Fäden' },
  { kind: 'handouts', label: 'Handouts' },
  { kind: 'maps', label: 'Karten' },
] as const satisfies readonly { kind: keyof SessionPlan; label: string }[];

export type PlanKind = (typeof PLAN_KINDS)[number]['kind'];
