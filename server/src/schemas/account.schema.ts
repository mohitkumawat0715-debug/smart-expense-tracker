import { z } from 'zod';
import { signedMoneySchema } from './common.schema';

const accountTypeEnum = z.enum(['CASH', 'BANK', 'CARD', 'UPI', 'WALLET']);

export const listAccountsSchema = z.object({
  query: z.object({
    isActive: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
  }),
});

export const createAccountSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Account name is required' })
      .trim()
      .min(1, 'Account name cannot be empty')
      .max(80, 'Account name must be at most 80 characters'),
    type: accountTypeEnum,
    balance: signedMoneySchema.optional().default('0'),
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional()
      .default('INR'),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateAccountSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid account ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(1).max(80).optional(),
      type: accountTypeEnum.optional(),
      balance: signedMoneySchema.optional(),
      currency: z.string().trim().length(3).toUpperCase().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export type ListAccountsQuery = z.infer<typeof listAccountsSchema>['query'];
export type CreateAccountInput = z.infer<typeof createAccountSchema>['body'];
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>['body'];
