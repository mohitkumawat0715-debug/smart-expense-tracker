import { z } from 'zod';
import { positiveMoneySchema } from './common.schema';

export const convertCurrencySchema = z.object({
  body: z.object({
    amount: positiveMoneySchema,
    from: z
      .string({ required_error: 'Source currency (from) is required' })
      .trim()
      .length(3, 'Source currency must be a 3-letter ISO code')
      .toUpperCase(),
    to: z
      .string({ required_error: 'Target currency (to) is required' })
      .trim()
      .length(3, 'Target currency must be a 3-letter ISO code')
      .toUpperCase(),
  }),
});

export type ConvertCurrencyInput = z.infer<typeof convertCurrencySchema>['body'];
