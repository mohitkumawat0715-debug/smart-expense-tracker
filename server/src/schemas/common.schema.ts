import { z } from 'zod';
import { Prisma } from '@prisma/client';

/**
 * Validates positive monetary amounts as decimal strings to avoid JS float precision issues.
 */
export const positiveMoneySchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val), {
    message: 'Amount must be a valid positive number with up to 2 decimal places',
  })
  .refine((val) => new Prisma.Decimal(val).gt(0), {
    message: 'Amount must be greater than 0',
  });

/**
 * Validates signed monetary amounts (e.g., initial account balance, which can be 0 or negative).
 */
export const signedMoneySchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^-?\d+(\.\d{1,2})?$/.test(val), {
    message: 'Balance must be a valid number with up to 2 decimal places',
  });

export const idParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid UUID identifier'),
  }),
});
