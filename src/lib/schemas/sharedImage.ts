import { z } from 'zod';

export const sharedImageSchema = z.object({
  mime: z.string(),
  data: z.string().describe('Base64'),
});
export type SharedImage = z.infer<typeof sharedImageSchema>;
