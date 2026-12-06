import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  createRecurringRule,
  deleteRecurringRule,
  listRecurringRules,
  processRecurringRules,
  updateRecurringRule,
} from '../services/recurring.service';
import { CreateRecurringInput, UpdateRecurringInput } from '../schemas/recurring.schema';

export const getRecurringRules = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const rules = await listRecurringRules(req.user.id);
    sendSuccess(res, rules, 'Recurring rules fetched successfully');
  }
);

export const postRecurringRule = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const input = req.body as CreateRecurringInput;
    const rule = await createRecurringRule(req.user.id, input);
    sendSuccess(res, rule, 'Recurring rule created successfully', 201);
  }
);

export const putRecurringRule = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const input = req.body as UpdateRecurringInput;
    const rule = await updateRecurringRule(req.user.id, req.params.id, input);
    sendSuccess(res, rule, 'Recurring rule updated successfully');
  }
);

export const removeRecurringRule = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    await deleteRecurringRule(req.user.id, req.params.id);
    sendSuccess(res, null, 'Recurring rule deleted successfully');
  }
);

export const postRunRecurringNow = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const result = await processRecurringRules(req.user.id);
    sendSuccess(
      res,
      result,
      `Processed ${result.processedCount} due recurring rule(s)`
    );
  }
);
