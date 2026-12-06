import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  createBudget,
  deleteBudget,
  getBudgetAlerts,
  listBudgets,
  updateBudget,
} from '../services/budget.service';
import {
  BudgetQueryInput,
  CreateBudgetInput,
  UpdateBudgetInput,
} from '../schemas/budget.schema';

export const postBudget = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as CreateBudgetInput;
  const budget = await createBudget(req.user.id, input);
  sendSuccess(res, budget, 'Budget created successfully', 201);
});

export const getBudgets = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as BudgetQueryInput;
  const budgets = await listBudgets(req.user.id, query);
  sendSuccess(res, budgets, 'Budgets fetched successfully');
});

export const getAlerts = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const alerts = await getBudgetAlerts(req.user.id);
  sendSuccess(res, alerts, 'Budget alerts fetched successfully');
});

export const putBudget = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as UpdateBudgetInput;
  const budget = await updateBudget(req.user.id, req.params.id, input);
  sendSuccess(res, budget, 'Budget updated successfully');
});

export const removeBudget = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  await deleteBudget(req.user.id, req.params.id);
  sendSuccess(res, null, 'Budget deleted successfully');
});
