import { z } from 'zod';

export const predictCategorySchema = z.object({
  body: z.object({
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description cannot be empty')
      .max(255, 'Description must be at most 255 characters'),
  }),
});

export const learnCategorySchema = z.object({
  body: z.object({
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description cannot be empty')
      .max(255, 'Description must be at most 255 characters'),
    correctCategoryId: z.string().uuid('Invalid correctCategoryId UUID'),
  }),
});

export type PredictCategoryInput = z.infer<typeof predictCategorySchema>['body'];
export type LearnCategoryInput = z.infer<typeof learnCategorySchema>['body'];
