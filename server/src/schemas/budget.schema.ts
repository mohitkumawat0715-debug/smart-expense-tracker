import { z } from 'zod';
import { positiveMoneySchema } from './common.schema';

const budgetPeriodEnum = z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']);

export const createBudgetSchema = z.object({
  body: z
    .object({
      categoryId: z.string().uuid('Invalid category ID'),
      amount: positiveMoneySchema,
      period: budgetPeriodEnum.default('MONTHLY'),
      startDate: z.coerce.date({ invalid_type_error: 'Invalid start date' }),
      endDate: z.coerce.date({ invalid_type_error: 'Invalid end date' }).optional(),
      alertThreshold: z.coerce
        .number()
        .int('Alert threshold must be a whole number')
        .min(1, 'Alert threshold must be between 1 and 100')
        .max(100, 'Alert threshold must be between 1 and 100')
        .default(80),
    })
    .refine((data) => !data.endDate || data.endDate >= data.startDate, {
      message: 'End date must be on or after start date',
      path: ['endDate'],
    }),
});

export const updateBudgetSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid budget ID'),
  }),
  body: z
    .object({
      categoryId: z.string().uuid('Invalid category ID').optional(),
      amount: positiveMoneySchema.optional(),
      period: budgetPeriodEnum.optional(),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().nullable().optional(),
      alertThreshold: z.coerce.number().int().min(1).max(100).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export const budgetQuerySchema = z.object({
  query: z.object({
    period: budgetPeriodEnum.optional(),
    categoryId: z.string().uuid().optional(),
  }),
});

export type CreateBudgetInput = z.infer<typeof createBudgetSchema>['body'];
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>['body'];
export type BudgetQueryInput = z.infer<typeof budgetQuerySchema>['query'];
