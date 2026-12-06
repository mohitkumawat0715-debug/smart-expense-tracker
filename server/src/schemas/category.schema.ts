import { z } from 'zod';

const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);

export const listCategoriesSchema = z.object({
  query: z.object({
    type: transactionTypeEnum.optional(),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Category name is required' })
      .trim()
      .min(1, 'Category name cannot be empty')
      .max(60, 'Category name must be at most 60 characters'),
    type: transactionTypeEnum,
    color: z
      .string()
      .trim()
      .max(20, 'Color must be at most 20 characters')
      .optional(),
    icon: z
      .string()
      .trim()
      .max(50, 'Icon must be at most 50 characters')
      .optional(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid category ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      type: transactionTypeEnum.optional(),
      color: z.string().trim().max(20).nullable().optional(),
      icon: z.string().trim().max(50).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesSchema>['query'];
export type CreateCategoryInput = z.infer<typeof createCategorySchema>['body'];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>['body'];
