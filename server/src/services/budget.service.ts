import { Budget, BudgetPeriod, Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import {
  BudgetQueryInput,
  CreateBudgetInput,
  UpdateBudgetInput,
} from '../schemas/budget.schema';

const BUDGET_INCLUDE = {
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

type BudgetWithCategory = Prisma.BudgetGetPayload<{
  include: typeof BUDGET_INCLUDE;
}>;

export interface BudgetWithUsage {
  id: string;
  userId: string;
  categoryId: string;
  category: BudgetWithCategory['category'];
  amount: string;
  period: BudgetPeriod;
  startDate: Date;
  endDate: Date | null;
  effectiveEndDate: Date;
  alertThreshold: number;
  spent: string;
  remaining: string;
  percentageUsed: number;
  isOverBudget: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function computeEffectiveEndDate(startDate: Date, endDate: Date | null, period: BudgetPeriod): Date {
  if (endDate) {
    return endDate;
  }

  const end = new Date(startDate.getTime());
  if (period === BudgetPeriod.WEEKLY) {
    end.setDate(end.getDate() + 7);
  } else if (period === BudgetPeriod.MONTHLY) {
    end.setMonth(end.getMonth() + 1);
  } else {
    end.setFullYear(end.getFullYear() + 1);
  }
  return end;
}

async function assertCategoryAccessible(userId: string, categoryId: string): Promise<void> {
  const category = await prisma.category.findUnique({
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

async function enrichBudgetWithUsage(
  userId: string,
  budget: BudgetWithCategory
): Promise<BudgetWithUsage> {
  const effectiveEndDate = computeEffectiveEndDate(
    budget.startDate,
    budget.endDate,
    budget.period
  );

  const agg = await prisma.transaction.aggregate({
    where: {
      userId,
      categoryId: budget.categoryId,
      type: TransactionType.EXPENSE,
      date: {
        gte: budget.startDate,
        lte: effectiveEndDate,
      },
    },
    _sum: {
      amountInBaseCurrency: true,
    },
  });

  const limit = budget.amount.toDecimalPlaces(2);
  const spent = (agg._sum.amountInBaseCurrency ?? new Prisma.Decimal(0)).toDecimalPlaces(2);
  const remaining = limit.sub(spent).toDecimalPlaces(2);
  const percentageUsed = limit.gt(0)
    ? spent.div(limit).mul(100).toDecimalPlaces(2).toNumber()
    : 0;
  const isOverBudget = spent.gt(limit);

  return {
    id: budget.id,
    userId: budget.userId,
    categoryId: budget.categoryId,
    category: budget.category,
    amount: limit.toFixed(2),
    period: budget.period,
    startDate: budget.startDate,
    endDate: budget.endDate,
    effectiveEndDate,
    alertThreshold: budget.alertThreshold,
    spent: spent.toFixed(2),
    remaining: remaining.toFixed(2),
    percentageUsed,
    isOverBudget,
    createdAt: budget.createdAt,
    updatedAt: budget.updatedAt,
  };
}

export async function createBudget(
  userId: string,
  input: CreateBudgetInput
): Promise<BudgetWithUsage> {
  await assertCategoryAccessible(userId, input.categoryId);

  const created = await prisma.budget.create({
    data: {
      userId,
      categoryId: input.categoryId,
      amount: new Prisma.Decimal(input.amount).toDecimalPlaces(2),
      period: input.period,
      startDate: input.startDate,
      endDate: input.endDate,
      alertThreshold: input.alertThreshold,
    },
    include: BUDGET_INCLUDE,
  });

  return enrichBudgetWithUsage(userId, created);
}

export async function listBudgets(
  userId: string,
  query: BudgetQueryInput
): Promise<BudgetWithUsage[]> {
  const budgets = await prisma.budget.findMany({
    where: {
      userId,
      ...(query.period ? { period: query.period } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    },
    include: BUDGET_INCLUDE,
    orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
  });

  return Promise.all(budgets.map((budget) => enrichBudgetWithUsage(userId, budget)));
}

export async function getBudgetAlerts(userId: string): Promise<BudgetWithUsage[]> {
  const budgetsWithUsage = await listBudgets(userId, {});
  return budgetsWithUsage.filter((budget) => budget.percentageUsed > 80);
}

export async function updateBudget(
  userId: string,
  budgetId: string,
  input: UpdateBudgetInput
): Promise<BudgetWithUsage> {
  const existing: Budget | null = await prisma.budget.findUnique({
    where: { id: budgetId },
  });

  if (!existing) {
    throw new AppError('Budget not found', 404);
  }
  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You do not own this budget', 403);
  }

  if (input.categoryId && input.categoryId !== existing.categoryId) {
    await assertCategoryAccessible(userId, input.categoryId);
  }

  const nextStartDate = input.startDate ?? existing.startDate;
  const nextEndDate = input.endDate !== undefined ? input.endDate : existing.endDate;
  if (nextEndDate && nextEndDate < nextStartDate) {
    throw new AppError('End date must be on or after start date', 400);
  }

  const updated = await prisma.budget.update({
    where: { id: budgetId },
    data: {
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.amount !== undefined
        ? { amount: new Prisma.Decimal(input.amount).toDecimalPlaces(2) }
        : {}),
      ...(input.period !== undefined ? { period: input.period } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.alertThreshold !== undefined ? { alertThreshold: input.alertThreshold } : {}),
    },
    include: BUDGET_INCLUDE,
  });

  return enrichBudgetWithUsage(userId, updated);
}

export async function deleteBudget(userId: string, budgetId: string): Promise<void> {
  const existing = await prisma.budget.findUnique({
    where: { id: budgetId },
  });

  if (!existing) {
    throw new AppError('Budget not found', 404);
  }
  if (existing.userId !== userId) {
    throw new AppError('Forbidden: You do not own this budget', 403);
  }

  await prisma.budget.delete({
    where: { id: budgetId },
  });
}
