import { z } from 'zod';
import { positiveMoneySchema } from './common.schema';

export const csvImportBodySchema = z.object({
  body: z.object({
    accountId: z.string().uuid('Invalid account ID').optional(),
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional(),
  }),
});

export const receiptImportBodySchema = z.object({
  body: z.object({
    accountId: z.string().uuid('Invalid account ID').optional(),
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional(),
  }),
});

export const csvRowSchema = z.object({
  date: z.coerce.date({ invalid_type_error: 'Invalid date value' }),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(1, 'Description cannot be empty')
    .max(255, 'Description must be at most 255 characters'),
  amount: positiveMoneySchema,
  type: z
    .string({ required_error: 'Type is required' })
    .trim()
    .toUpperCase()
    .pipe(z.enum(['INCOME', 'EXPENSE'])),
  category: z.string().trim().max(60).optional().default(''),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => val === '' || val.length === 3, {
      message: 'Currency must be a 3-letter ISO code',
    })
    .optional()
    .default(''),
});

export type CsvImportBodyInput = z.infer<typeof csvImportBodySchema>['body'];
export type ReceiptImportBodyInput = z.infer<typeof receiptImportBodySchema>['body'];
export type CsvRowInput = z.infer<typeof csvRowSchema>;
