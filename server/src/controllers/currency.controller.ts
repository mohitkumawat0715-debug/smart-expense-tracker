import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { convertCurrency, listCurrencyRates } from '../services/currency.service';
import { ConvertCurrencyInput } from '../schemas/currency.schema';

export const getRates = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const rates = await listCurrencyRates();
  sendSuccess(res, rates, 'Currency rates fetched successfully');
});

export const postConvert = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const input = req.body as ConvertCurrencyInput;
  const result = await convertCurrency(input);
  res.status(200).json({
    success: true,
    data: result,
    convertedAmount: result.convertedAmount,
    message: 'Currency converted successfully',
  });
});
