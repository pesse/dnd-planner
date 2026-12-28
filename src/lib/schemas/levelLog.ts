/**
 * Das Aufstiegs-Protokoll am Charakter: je Aufstieg die Eingaben (zum erneuten Bearbeiten) und
 * die Feldänderungen (zum Zurücknehmen).
 */
import { z } from 'zod';
import { FEAT_CATEGORIES } from './vocabulary';
import { optionPickSchema } from './optionPick';

/** `index` zählt bei `removed` in der alten, bei `added` in der neuen Liste. */
const listItemSchema = z.object({ index: z.number().int().min(0), value: z.unknown() });

const patchPath = z.array(z.string()).min(1).describe('Feldpfad im Charakter, etwa ["abilities","str"].');

/**
 * Listen als Zu- und Abgänge statt als Vorher/Nachher: so bleibt beim Zurücknehmen stehen, was
 * seit dem Aufstieg dazukam.
 */
export const characterPatchSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('value'),
    path: patchPath,
    before: z.unknown().optional().describe('Fehlt = das Feld gab es nicht.'),
    after: z.unknown().optional(),
  }),
  z.object({ kind: z.literal('list'), path: patchPath, removed: z.array(listItemSchema), added: z.array(listItemSchema) }),
  z.object({ kind: z.literal('lines'), path: patchPath, removed: z.array(listItemSchema), added: z.array(listItemSchema) }),
  z.object({ kind: z.literal('created'), path: patchPath }).describe('Behälter, den der Aufstieg erst anlegte.'),
]);

export const levelUpInputsSchema = z.object({
  subclass: z.object({ key: z.string(), name: z.string() }).optional(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])).default({}).describe('Antworten je Frage-Id.'),
  optionPicks: z.array(optionPickSchema).default([]).describe('Endstand der im Aufstieg gezeigten Pools.'),
  feats: z
    .array(z.object({ key: z.string().default(''), name: z.string(), slot: z.enum(FEAT_CATEGORIES).optional() }))
    .default([]),
  styles: z.array(z.string()).default([]).describe('Talent-Keys neuer Kampfstile.'),
  styleSwaps: z.array(z.object({ from: z.string(), to: z.string() })).default([]),
  pins: z.array(z.string()).default([]),
  hpRolls: z.record(z.string(), z.array(z.number().int())).default({}).describe('Einzelwürfe je Frage-Id.'),
});

export const levelLogEntrySchema = z.object({
  classKey: z.string(),
  className: z.string().default(''),
  fromLevel: z.number().int().min(0).describe('Klassenstufe davor; 0 = Klasse kam neu dazu.'),
  toLevel: z.number().int().min(1).max(20),
  inputs: levelUpInputsSchema,
  patches: z.array(characterPatchSchema).default([]),
});

export type CharacterPatch = z.infer<typeof characterPatchSchema>;
export type LevelUpInputs = z.infer<typeof levelUpInputsSchema>;
export type LevelLogEntry = z.infer<typeof levelLogEntrySchema>;
