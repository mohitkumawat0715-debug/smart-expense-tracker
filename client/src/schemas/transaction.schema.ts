import { z } from 'zod';

export const transactionFormSchema = z.object({
  accountId: z.string().uuid('Please select an account'),
  categoryId: z.string(),
  amount: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && parseFloat(v) > 0, {
      message: 'Enter a valid positive amount (up to 2 decimals)',
    }),
  currency: z.string().trim().length(3, '3-letter currency code'),
  type: z.enum(['INCOME', 'EXPENSE']),
  description: z.string().trim().min(1, 'Description is required').max(255),
  date: z.string().min(1, 'Date is required'),
  notes: z.string().trim().max(1000),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
