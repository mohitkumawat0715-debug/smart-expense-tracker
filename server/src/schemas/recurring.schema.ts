import { z } from 'zod';
import { positiveMoneySchema } from './common.schema';

const frequencyEnum = z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']);
const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);

export const createRecurringSchema = z.object({
  body: z.object({
    accountId: z.string().uuid('Invalid account ID'),
    categoryId: z.string().uuid('Invalid category ID'),
    amount: positiveMoneySchema,
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional()
      .default('INR'),
    type: transactionTypeEnum.optional().default('EXPENSE'),
    frequency: frequencyEnum,
    startDate: z.coerce.date({ invalid_type_error: 'Invalid start date' }).optional(),
    endDate: z.coerce.date({ invalid_type_error: 'Invalid end date' }).optional(),
    description: z.string().trim().max(255).optional(),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateRecurringSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid recurring rule ID'),
  }),
  body: z
    .object({
      accountId: z.string().uuid('Invalid account ID').optional(),
      categoryId: z.string().uuid('Invalid category ID').optional(),
      amount: positiveMoneySchema.optional(),
      currency: z.string().trim().length(3).toUpperCase().optional(),
      type: transactionTypeEnum.optional(),
      frequency: frequencyEnum.optional(),
      nextRunDate: z.coerce.date().optional(),
      endDate: z.coerce.date().nullable().optional(),
      description: z.string().trim().max(255).nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export type CreateRecurringInput = z.infer<typeof createRecurringSchema>['body'];
export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema>['body'];
