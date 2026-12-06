import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  createAccount,
  deleteAccount,
  listAccounts,
  updateAccount,
} from '../services/account.service';
import {
  CreateAccountInput,
  ListAccountsQuery,
  UpdateAccountInput,
} from '../schemas/account.schema';

export const getAccounts = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const query = req.query as unknown as ListAccountsQuery;
  const accounts = await listAccounts(req.user.id, query);
  sendSuccess(res, accounts, 'Accounts fetched successfully');
});

export const postAccount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as CreateAccountInput;
  const account = await createAccount(req.user.id, input);
  sendSuccess(res, account, 'Account created successfully', 201);
});

export const putAccount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const input = req.body as UpdateAccountInput;
  const account = await updateAccount(req.user.id, req.params.id, input);
  sendSuccess(res, account, 'Account updated successfully');
});

export const removeAccount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  await deleteAccount(req.user.id, req.params.id);
  sendSuccess(res, null, 'Account deleted successfully');
});
