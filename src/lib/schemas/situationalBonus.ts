/** Ein Bonus, der nur in einer Lage gilt, die die App nicht kennt — er zählt nie, er steht als Hinweis. */
import { z } from 'zod';
import { linkLabels } from '../utils/text';

export const situationalBonusSchema = z.object({
  value: z.number().int(),
  condition: z.string().describe('Die Lage aus dem Regeltext, englisch ("against ranged attack rolls").'),
  conditionDe: z.string().optional().describe('Dieselbe Lage deutsch ("gegen Fernkampfangriffe"); so zeigt sie der Bogen.'),
});
export type SituationalBonus = z.infer<typeof situationalBonusSchema>;

/** Die Lage als Klartext — die Vault-Fassung trägt Regel-Links, die Klartext-Senken roh zeigten. */
export const situationalLabelDe = (b: { condition?: string; conditionDe?: string }): string =>
  linkLabels(b.conditionDe?.trim() || b.condition?.trim() || '');
