import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  learnCategoryCorrection,
  predictCategory,
} from '../services/categorize.service';
import { LearnCategoryInput, PredictCategoryInput } from '../schemas/categorize.schema';

export const postPredictCategory = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);

    const input = req.body as PredictCategoryInput;
    const result = await predictCategory(input.description, req.user.id);

    res.status(200).json({
      success: true,
      predictedCategory: result.predictedCategory,
      confidence: result.confidence,
      ruleMatched: result.ruleMatched,
      data: result,
      message: 'Category predicted successfully',
    });
  }
);

export const postLearnCategory = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);

    const input = req.body as LearnCategoryInput;
    const rule = await learnCategoryCorrection(
      req.user.id,
      input.description,
      input.correctCategoryId
    );

    sendSuccess(res, rule, 'Category rule learned successfully', 201);
  }
);
