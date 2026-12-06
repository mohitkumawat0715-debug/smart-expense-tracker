import { Account, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import {
  CreateAccountInput,
  ListAccountsQuery,
  UpdateAccountInput,
} from '../schemas/account.schema';

export async function listAccounts(
  userId: string,
  query: ListAccountsQuery
): Promise<Account[]> {
  return prisma.account.findMany({
    where: {
      userId,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    },
    orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function createAccount(
  userId: string,
  input: CreateAccountInput
): Promise<Account> {
  return prisma.account.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      balance: new Prisma.Decimal(input.balance),
      currency: input.currency,
      isActive: input.isActive,
    },
  });
}

export async function updateAccount(
  userId: string,
  accountId: string,
  input: UpdateAccountInput
): Promise<Account> {
  const existing = await prisma.account.findUnique({
    where: { id: accountId },
  });

  if (!existing) {
    throw new AppError('Account not found', 404);
  }

  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You do not own this account', 403);
  }

  return prisma.account.update({
    where: { id: accountId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.balance !== undefined ? { balance: new Prisma.Decimal(input.balance) } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteAccount(userId: string, accountId: string): Promise<void> {
  const existing = await prisma.account.findUnique({
    where: { id: accountId },
  });

  if (!existing) {
    throw new AppError('Account not found', 404);
  }

  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You do not own this account', 403);
  }

  const transactionCount = await prisma.transaction.count({
    where: { accountId },
  });

  if (transactionCount > 0) {
    throw new AppError(
      'Cannot delete account with existing transactions. Deactivate it or remove its transactions first.',
      400
    );
  }

  await prisma.account.delete({
    where: { id: accountId },
  });
}
