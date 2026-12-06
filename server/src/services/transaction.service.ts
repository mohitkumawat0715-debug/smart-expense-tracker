import { Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { PaginationMeta } from '../utils/response';
import { autoCategorize, learnCategoryCorrection } from './categorize.service';
import {
  CreateTransactionInput,
  TransactionQueryInput,
  TransactionSummaryQueryInput,
  UpdateTransactionInput,
} from '../schemas/transaction.schema';

const TRANSACTION_INCLUDE = {
  account: {
    select: {
      id: true,
      name: true,
      type: true,
      currency: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      type: true,
      color: true,
      icon: true,
    },
  },
} as const;

export type TransactionWithRelations = Prisma.TransactionGetPayload<{
  include: typeof TRANSACTION_INCLUDE;
}>;

export interface PaginatedTransactionsResult {
  items: TransactionWithRelations[];
  pagination: PaginationMeta;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  type: TransactionType;
  color: string | null;
  icon: string | null;
  total: string;
  count: number;
  percentage: number;
}

export interface TransactionSummaryResult {
  totalIncome: string;
  totalExpense: string;
  balance: string;
  baseCurrency: string;
  byCategory: CategoryBreakdownItem[];
}

function getSignedBalanceDelta(type: TransactionType, amount: Prisma.Decimal): Prisma.Decimal {
  return type === TransactionType.INCOME ? amount : amount.neg();
}

async function resolveExchangeRate(
  tx: Prisma.TransactionClient,
  fromCurrency: string,
  toCurrency: string
): Promise<Prisma.Decimal> {
  if (fromCurrency === toCurrency) {
    return new Prisma.Decimal(1);
  }

  const rateRecord = await tx.currencyRate.findUnique({
    where: {
      fromCurrency_toCurrency: {
        fromCurrency,
        toCurrency,
      },
    },
    select: { rate: true },
  });

  return rateRecord ? rateRecord.rate : new Prisma.Decimal(1);
}

async function assertAccountOwnership(
  tx: Prisma.TransactionClient,
  userId: string,
  accountId: string
): Promise<{ id: string; currency: string }> {
  const account = await tx.account.findUnique({
    where: { id: accountId },
    select: { id: true, userId: true, currency: true },
  });

  if (!account) {
    throw new AppError('Account not found', 404);
  }
  if (account.userId !== userId) {
    throw new AppError('Forbidden: Account does not belong to the user', 403);
  }

  return { id: account.id, currency: account.currency };
}

async function assertCategoryAccessible(
  tx: Prisma.TransactionClient,
  userId: string,
  categoryId: string
): Promise<void> {
  const category = await tx.category.findUnique({
    where: { id: categoryId },
    select: { id: true, userId: true, isDefault: true },
  });

  if (!category) {
    throw new AppError('Category not found', 404);
  }

  const isOwned = category.userId === userId;
  const isGlobalDefault = category.userId === null && category.isDefault;

  if (!isOwned && !isGlobalDefault) {
    throw new AppError('Forbidden: Category is not accessible to this user', 403);
  }
}

export async function createTransaction(
  userId: string,
  userBaseCurrency: string,
  input: CreateTransactionInput
): Promise<TransactionWithRelations> {
  // Auto-assign category via Rules + ML engine when categoryId is omitted
  let resolvedCategoryId = input.categoryId;
  if (!resolvedCategoryId) {
    const autoCategory = await autoCategorize(
      input.description ?? input.notes ?? '',
      userId,
      input.type
    );
    resolvedCategoryId = autoCategory.id;
  }

  return prisma.$transaction(async (tx) => {
    await assertAccountOwnership(tx, userId, input.accountId);
    await assertCategoryAccessible(tx, userId, resolvedCategoryId);

    const amountDecimal = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
    const exchangeRate = await resolveExchangeRate(tx, input.currency, userBaseCurrency);
    const amountInBaseCurrency = amountDecimal.mul(exchangeRate).toDecimalPlaces(2);

    const created = await tx.transaction.create({
      data: {
        userId,
        accountId: input.accountId,
        categoryId: resolvedCategoryId,
        amount: amountDecimal,
        currency: input.currency,
        amountInBaseCurrency,
        exchangeRate,
        type: input.type,
        description: input.description,
        date: input.date,
        notes: input.notes,
        receiptUrl: input.receiptUrl,
        isRecurring: input.isRecurring,
      },
      include: TRANSACTION_INCLUDE,
    });

    const delta = getSignedBalanceDelta(input.type, amountDecimal);
    await tx.account.update({
      where: { id: input.accountId },
      data: {
        balance: {
          increment: delta,
        },
      },
    });

    return created;
  });
}

export async function listTransactions(
  userId: string,
  query: TransactionQueryInput
): Promise<PaginatedTransactionsResult> {
  const where: Prisma.TransactionWhereInput = {
    userId,
    ...(query.type ? { type: query.type } : {}),
    ...(query.category ? { categoryId: query.category } : {}),
    ...(query.fromDate || query.toDate
      ? {
          date: {
            ...(query.fromDate ? { gte: query.fromDate } : {}),
            ...(query.toDate ? { lte: query.toDate } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { description: { contains: query.search, mode: 'insensitive' } },
            { notes: { contains: query.search, mode: 'insensitive' } },
            { category: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [total, items] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: TRANSACTION_INCLUDE,
      orderBy: { [query.sortBy]: query.sortOrder },
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    items,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
    },
  };
}

export async function getTransactionById(
  userId: string,
  transactionId: string
): Promise<TransactionWithRelations> {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: TRANSACTION_INCLUDE,
  });

  if (!transaction) {
    throw new AppError('Transaction not found', 404);
  }
  if (transaction.userId !== userId) {
    throw new AppError('Forbidden: You do not own this transaction', 403);
  }

  return transaction;
}

export async function updateTransaction(
  userId: string,
  userBaseCurrency: string,
  transactionId: string,
  input: UpdateTransactionInput
): Promise<TransactionWithRelations> {
  let categoryChanged = false;
  let learningDescription: string | null = null;
  let learnedCategoryId: string | null = null;

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!existing) {
      throw new AppError('Transaction not found', 404);
    }
    if (existing.userId !== userId) {
      throw new AppError('Forbidden: You do not own this transaction', 403);
    }

    const nextAccountId = input.accountId ?? existing.accountId;
    const nextCategoryId = input.categoryId ?? existing.categoryId;
    const nextType = input.type ?? existing.type;
    const nextCurrency = input.currency ?? existing.currency;
    const nextAmount =
      input.amount !== undefined
        ? new Prisma.Decimal(input.amount).toDecimalPlaces(2)
        : existing.amount;

    if (input.accountId && input.accountId !== existing.accountId) {
      await assertAccountOwnership(tx, userId, input.accountId);
    }
    if (input.categoryId && input.categoryId !== existing.categoryId) {
      await assertCategoryAccessible(tx, userId, input.categoryId);
      categoryChanged = true;
      learningDescription = input.description ?? existing.description;
      learnedCategoryId = input.categoryId;
    }

    const exchangeRate =
      input.currency !== undefined && input.currency !== existing.currency
        ? await resolveExchangeRate(tx, nextCurrency, userBaseCurrency)
        : existing.exchangeRate;

    const amountInBaseCurrency = nextAmount.mul(exchangeRate).toDecimalPlaces(2);

    // 1. Reverse old transaction's effect on the previous account
    const oldDelta = getSignedBalanceDelta(existing.type, existing.amount);
    await tx.account.update({
      where: { id: existing.accountId },
      data: {
        balance: {
          increment: oldDelta.neg(),
        },
      },
    });

    // 2. Apply new transaction's effect on the target account
    const newDelta = getSignedBalanceDelta(nextType, nextAmount);
    await tx.account.update({
      where: { id: nextAccountId },
      data: {
        balance: {
          increment: newDelta,
        },
      },
    });

    // 3. Persist updated transaction record
    return tx.transaction.update({
      where: { id: transactionId },
      data: {
        accountId: nextAccountId,
        categoryId: nextCategoryId,
        amount: nextAmount,
        currency: nextCurrency,
        exchangeRate,
        amountInBaseCurrency,
        type: nextType,
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.receiptUrl !== undefined ? { receiptUrl: input.receiptUrl } : {}),
        ...(input.isRecurring !== undefined ? { isRecurring: input.isRecurring } : {}),
      },
      include: TRANSACTION_INCLUDE,
    });
  });

  // Learning loop: persist keyword -> category mapping when user manually corrects category
  if (categoryChanged && learningDescription && learnedCategoryId) {
    try {
      await learnCategoryCorrection(userId, learningDescription, learnedCategoryId);
    } catch {
      // Non-blocking: learning failure should not fail a completed transaction update
    }
  }

  return updated;
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!existing) {
      throw new AppError('Transaction not found', 404);
    }
    if (existing.userId !== userId) {
      throw new AppError('Forbidden: You do not own this transaction', 403);
    }

    await tx.transaction.delete({
      where: { id: transactionId },
    });

    const oldDelta = getSignedBalanceDelta(existing.type, existing.amount);
    await tx.account.update({
      where: { id: existing.accountId },
      data: {
        balance: {
          increment: oldDelta.neg(),
        },
      },
    });
  });
}

export async function getTransactionSummary(
  userId: string,
  baseCurrency: string,
  query: TransactionSummaryQueryInput
): Promise<TransactionSummaryResult> {
  const where: Prisma.TransactionWhereInput = {
    userId,
    ...(query.fromDate || query.toDate
      ? {
          date: {
            ...(query.fromDate ? { gte: query.fromDate } : {}),
            ...(query.toDate ? { lte: query.toDate } : {}),
          },
        }
      : {}),
  };

  const [typeGroups, categoryGroups] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where,
      _sum: { amountInBaseCurrency: true },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId', 'type'],
      where,
      _sum: { amountInBaseCurrency: true },
      _count: { _all: true },
    }),
  ]);

  let totalIncome = new Prisma.Decimal(0);
  let totalExpense = new Prisma.Decimal(0);

  for (const group of typeGroups) {
    const sum = group._sum.amountInBaseCurrency ?? new Prisma.Decimal(0);
    if (group.type === TransactionType.INCOME) {
      totalIncome = sum;
    } else {
      totalExpense = sum;
    }
  }

  const balance = totalIncome.sub(totalExpense).toDecimalPlaces(2);

  const categoryIds = categoryGroups.map((g) => g.categoryId);
  const categories =
    categoryIds.length > 0
      ? await prisma.category.findMany({
          where: { id: { in: categoryIds } },
          select: { id: true, name: true, color: true, icon: true },
        })
      : [];

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const byCategory: CategoryBreakdownItem[] = categoryGroups
    .map((group) => {
      const cat = categoryMap.get(group.categoryId);
      const total = (group._sum.amountInBaseCurrency ?? new Prisma.Decimal(0)).toDecimalPlaces(2);
      const denominator = group.type === TransactionType.INCOME ? totalIncome : totalExpense;
      const percentage = denominator.gt(0)
        ? total.div(denominator).mul(100).toDecimalPlaces(2).toNumber()
        : 0;

      return {
        categoryId: group.categoryId,
        categoryName: cat?.name ?? 'Unknown',
        type: group.type,
        color: cat?.color ?? null,
        icon: cat?.icon ?? null,
        total: total.toFixed(2),
        count: group._count._all,
        percentage,
      };
    })
    .sort((a, b) => new Prisma.Decimal(b.total).comparedTo(new Prisma.Decimal(a.total)));

  return {
    totalIncome: totalIncome.toFixed(2),
    totalExpense: totalExpense.toFixed(2),
    balance: balance.toFixed(2),
    baseCurrency,
    byCategory,
  };
}
