/** Eine Wahl aus einem Options-Pool, wie der Charakter und das Aufstiegs-Protokoll sie führen. */
import { z } from 'zod';

/**
 * `value` ist das kanonische ENGLISCHE Label der Deklaration (`choiceOptionSchema.value`) und
 * damit der Anker, `valueDe` das Zitat fürs Anzeigen — dieselbe Aufteilung wie
 * `choice`/`choiceDe` im Ledger.
 */
export const optionPickSchema = z.object({
  sourceKey: z.string().default('').describe('Key des Merkmals, dessen Pool die Option stellt.'),
  value: z.string().default(''),
  valueDe: z.string().default(''),
});
