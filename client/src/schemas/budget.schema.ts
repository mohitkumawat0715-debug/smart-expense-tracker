import { z } from 'zod';

export const budgetFormSchema = z.object({
  categoryId: z.string().uuid('Please select a category'),
  amount: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && parseFloat(v) > 0, {
      message: 'Enter a valid positive budget limit',
    }),
  period: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string(),
  alertThreshold: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 100;
    }, 'Alert threshold must be a whole number between 1 and 100'),
});

export type BudgetFormValues = z.infer<typeof budgetFormSchema>;
