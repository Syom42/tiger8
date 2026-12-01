import { z } from 'zod';

export const MAX_PLATE_BYTES = 750_000;
export const plateResult = z.object({
  foods: z.array(z.object({
    label: z.string().trim().min(1).max(80),
    query: z.string().trim().min(2).max(80).regex(/^[A-Za-z][A-Za-z ,'-]*$/),
  })).max(6),
});
export type PlateFood = z.infer<typeof plateResult>['foods'][number];
