import { z } from 'zod';

export const foodTranslation = z.object({ foods: z.array(z.object({
  source: z.string().trim().min(1).max(1200),
  query: z.string().trim().min(2).max(100).regex(/^[A-Za-z][A-Za-z0-9 ,.'%()-]*$/).nullable(),
})).min(1).max(6) });
