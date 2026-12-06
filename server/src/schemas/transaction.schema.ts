import { z } from 'zod';
import { positiveMoneySchema } from './common.schema';
import { escapeHtml } from '../utils/sanitize';

const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);
const sortByEnum = z.enum(['date', 'amount', 'createdAt']);
const sortOrderEnum = z.enum(['asc', 'desc']);

export const createTransactionSchema = z.object({
  body: z.object({
    accountId: z.string().uuid('Invalid account ID'),
    categoryId: z.string().uuid('Invalid category ID').optional(),
    amount: positiveMoneySchema,
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional()
      .default('INR'),
    type: transactionTypeEnum,
    description: z.string().trim().max(255).transform(escapeHtml).optional(),
    date: z.coerce.date({ invalid_type_error: 'Invalid transaction date' }),
    notes: z.string().trim().max(1000).transform(escapeHtml).optional(),
    receiptUrl: z.string().url('Invalid receipt URL').optional(),
    isRecurring: z.boolean().optional().default(false),
  }),
});

export const updateTransactionSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid transaction ID'),
  }),
  body: z
    .object({
      accountId: z.string().uuid('Invalid account ID').optional(),
      categoryId: z.string().uuid('Invalid category ID').optional(),
      amount: positiveMoneySchema.optional(),
      currency: z.string().trim().length(3).toUpperCase().optional(),
      type: transactionTypeEnum.optional(),
      description: z
        .string()
        .trim()
        .max(255)
        .transform(escapeHtml)
        .nullable()
        .optional(),
      date: z.coerce.date().optional(),
      notes: z
        .string()
        .trim()
        .max(1000)
        .transform(escapeHtml)
        .nullable()
        .optional(),
      receiptUrl: z.string().url('Invalid receipt URL').nullable().optional(),
      isRecurring: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export const transactionQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    category: z.string().uuid('Invalid category filter UUID').optional(),
    type: transactionTypeEnum.optional(),
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    sortBy: sortByEnum.default('date'),
    sortOrder: sortOrderEnum.default('desc'),
  }),
});

export const transactionSummaryQuerySchema = z.object({
  query: z.object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
  }),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>['body'];
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>['body'];
export type TransactionQueryInput = z.infer<typeof transactionQuerySchema>['query'];
export type TransactionSummaryQueryInput = z.infer<typeof transactionSummaryQuerySchema>['query'];
