import { z } from 'zod';

const now = new Date();

export const monthlyReportQuerySchema = z.object({
  query: z.object({
    year: z.coerce
      .number()
      .int()
      .min(2000)
      .max(2100)
      .default(now.getFullYear()),
    month: z.coerce
      .number()
      .int()
      .min(1)
      .max(12)
      .default(now.getMonth() + 1),
  }),
});

export const categoryReportQuerySchema = z.object({
  query: z.object({
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format')
      .optional(),
    type: z.enum(['INCOME', 'EXPENSE', 'ALL']).default('EXPENSE'),
  }),
});

export const cashflowReportQuerySchema = z.object({
  query: z.object({
    months: z.coerce.number().int().min(1).max(24).default(6),
  }),
});

export const exportReportQuerySchema = z.object({
  query: z.object({
    format: z.enum(['csv']).default('csv'),
  }),
});

export type MonthlyReportQuery = z.infer<typeof monthlyReportQuerySchema>['query'];
export type CategoryReportQuery = z.infer<typeof categoryReportQuerySchema>['query'];
export type CashflowReportQuery = z.infer<typeof cashflowReportQuerySchema>['query'];
export type ExportReportQuery = z.infer<typeof exportReportQuerySchema>['query'];
