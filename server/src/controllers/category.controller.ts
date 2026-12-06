import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../services/category.service';
import {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from '../schemas/category.schema';

export const getCategories = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as ListCategoriesQuery;
  const categories = await listCategories(req.user.id, query);
  sendSuccess(res, categories, 'Categories fetched successfully');
});

export const postCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as CreateCategoryInput;
  const category = await createCategory(req.user.id, input);
  sendSuccess(res, category, 'Category created successfully', 201);
});

export const putCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as UpdateCategoryInput;
  const category = await updateCategory(req.user.id, req.params.id, input);
  sendSuccess(res, category, 'Category updated successfully');
});

export const removeCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  await deleteCategory(req.user.id, req.params.id);
  sendSuccess(res, null, 'Category deleted successfully');
});
