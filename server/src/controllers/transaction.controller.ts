import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPaginatedSuccess, sendSuccess } from '../utils/response';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  getTransactionSummary,
  listTransactions,
  updateTransaction,
} from '../services/transaction.service';
import {
  CreateTransactionInput,
  TransactionQueryInput,
  TransactionSummaryQueryInput,
  UpdateTransactionInput,
} from '../schemas/transaction.schema';

export const postTransaction = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const input = req.body as CreateTransactionInput;
    const transaction = await createTransaction(req.user.id, req.user.baseCurrency, input);
    sendSuccess(res, transaction, 'Transaction created successfully', 201);
  }
);

export const getTransactions = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const query = req.query as unknown as TransactionQueryInput;
    const { items, pagination } = await listTransactions(req.user.id, query);
    sendPaginatedSuccess(res, items, pagination, 'Transactions fetched successfully');
  }
);

export const getSingleTransaction = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const transaction = await getTransactionById(req.user.id, req.params.id);
    sendSuccess(res, transaction, 'Transaction fetched successfully');
  }
);

export const putTransaction = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as UpdateTransactionInput;
  const transaction = await updateTransaction(
    req.user.id,
    req.user.baseCurrency,
    req.params.id,
    input
  );
  sendSuccess(res, transaction, 'Transaction updated successfully');
});

export const removeTransaction = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    await deleteTransaction(req.user.id, req.params.id);
    sendSuccess(res, null, 'Transaction deleted successfully');
  }
);

export const getSummary = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as TransactionSummaryQueryInput;
  const summary = await getTransactionSummary(req.user.id, req.user.baseCurrency, query);
  sendSuccess(res, summary, 'Transaction summary fetched successfully');
});
