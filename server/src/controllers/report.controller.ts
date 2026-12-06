import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  exportUserTransactionsCsv,
  getBudgetBurnReport,
  getCashflowReport,
  getCategoryReport,
  getMonthlyReport,
} from '../services/report.service';
import {
  CashflowReportQuery,
  CategoryReportQuery,
  MonthlyReportQuery,
} from '../schemas/report.schema';

export const getMonthly = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as MonthlyReportQuery;
  const report = await getMonthlyReport(req.user.id, query.year, query.month);
  sendSuccess(res, report, 'Monthly report fetched successfully');
});

export const getCategory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as CategoryReportQuery;
  const report = await getCategoryReport(req.user.id, query.month, query.type);
  sendSuccess(res, report, 'Category report fetched successfully');
});

export const getCashflow = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as CashflowReportQuery;
  const report = await getCashflowReport(req.user.id, query.months);
  sendSuccess(res, report, 'Cashflow report fetched successfully');
});

export const getBudgetBurn = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const report = await getBudgetBurnReport(req.user.id);
  sendSuccess(res, report, 'Budget burn report fetched successfully');
});

export const getExport = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const csv = await exportUserTransactionsCsv(req.user.id);
  const filename = `smart-expense-transactions-${new Date().toISOString().split('T')[0]}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
});
