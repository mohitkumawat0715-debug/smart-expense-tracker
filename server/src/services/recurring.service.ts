import { Frequency, NotificationType, Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { getExchangeRate } from './currency.service';
import { CreateRecurringInput, UpdateRecurringInput } from '../schemas/recurring.schema';

const RECURRING_INCLUDE = {
  account: {
    select: { id: true, name: true, type: true, currency: true },
  },
  category: {
    select: { id: true, name: true, type: true, color: true, icon: true },
  },
} as const;

export type RecurringRuleWithRelations = Prisma.RecurringRuleGetPayload<{
  include: typeof RECURRING_INCLUDE;
}>;

export interface ProcessRecurringResult {
  processedCount: number;
  createdTransactionIds: string[];
}

export function calculateNextRunDate(fromDate: Date, frequency: Frequency): Date {
  const next = new Date(fromDate.getTime());
  switch (frequency) {
    case Frequency.DAILY:
      next.setDate(next.getDate() + 1);
      break;
    case Frequency.WEEKLY:
      next.setDate(next.getDate() + 7);
      break;
    case Frequency.MONTHLY:
      next.setMonth(next.getMonth() + 1);
      break;
    case Frequency.YEARLY:
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

async function assertAccountAndCategory(
  userId: string,
  accountId: string,
  categoryId: string
): Promise<void> {
  const [account, category] = await Promise.all([
    prisma.account.findUnique({ where: { id: accountId }, select: { userId: true } }),
    prisma.category.findUnique({
      where: { id: categoryId },
      select: { userId: true, isDefault: true },
    }),
  ]);

  if (!account) throw new AppError('Account not found', 404);
  if (account.userId !== userId) throw new AppError('Forbidden: Account not owned by user', 403);

  if (!category) throw new AppError('Category not found', 404);
  if (category.userId !== userId && !(category.userId === null && category.isDefault)) {
    throw new AppError('Forbidden: Category not accessible to user', 403);
  }
}

export async function listRecurringRules(userId: string): Promise<RecurringRuleWithRelations[]> {
  return prisma.recurringRule.findMany({
    where: { userId },
    include: RECURRING_INCLUDE,
    orderBy: [{ isActive: 'desc' }, { nextRunDate: 'asc' }],
  });
}

export async function createRecurringRule(
  userId: string,
  input: CreateRecurringInput
): Promise<RecurringRuleWithRelations> {
  await assertAccountAndCategory(userId, input.accountId, input.categoryId);

  const firstRunDate = input.startDate ?? new Date();
  if (input.endDate && input.endDate < firstRunDate) {
    throw new AppError('End date must be on or after start date', 400);
  }

  return prisma.recurringRule.create({
    data: {
      userId,
      accountId: input.accountId,
      categoryId: input.categoryId,
      type: input.type,
      amount: new Prisma.Decimal(input.amount).toDecimalPlaces(2),
      currency: input.currency,
      frequency: input.frequency,
      nextRunDate: firstRunDate,
      endDate: input.endDate,
      description: input.description,
      isActive: input.isActive,
    },
    include: RECURRING_INCLUDE,
  });
}

export async function updateRecurringRule(
  userId: string,
  ruleId: string,
  input: UpdateRecurringInput
): Promise<RecurringRuleWithRelations> {
  const existing = await prisma.recurringRule.findUnique({ where: { id: ruleId } });
  if (!existing) throw new AppError('Recurring rule not found', 404);
  if (existing.userId !== userId) throw new AppError('Forbidden: Rule not owned by user', 403);

  if (input.accountId || input.categoryId) {
    await assertAccountAndCategory(
      userId,
      input.accountId ?? existing.accountId,
      input.categoryId ?? existing.categoryId
    );
  }

  return prisma.recurringRule.update({
    where: { id: ruleId },
    data: {
      ...(input.accountId !== undefined ? { accountId: input.accountId } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.amount !== undefined
        ? { amount: new Prisma.Decimal(input.amount).toDecimalPlaces(2) }
        : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.nextRunDate !== undefined ? { nextRunDate: input.nextRunDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: RECURRING_INCLUDE,
  });
}

export async function deleteRecurringRule(userId: string, ruleId: string): Promise<void> {
  const existing = await prisma.recurringRule.findUnique({ where: { id: ruleId } });
  if (!existing) throw new AppError('Recurring rule not found', 404);
  if (existing.userId !== userId) throw new AppError('Forbidden: Rule not owned by user', 403);

  await prisma.recurringRule.delete({ where: { id: ruleId } });
}

/**
 * Finds all active due recurring rules (nextRunDate <= now),
 * creates transactions, updates account balances atomically via $transaction,
 * advances nextRunDate, and emits in-app notifications.
 */
export async function processRecurringRules(userId?: string): Promise<ProcessRecurringResult> {
  const now = new Date();

  const dueRules = await prisma.recurringRule.findMany({
    where: {
      isActive: true,
      nextRunDate: { lte: now },
      ...(userId ? { userId } : {}),
      OR: [{ endDate: null }, { endDate: { gte: now } }],
    },
    include: {
      user: { select: { id: true, baseCurrency: true } },
      category: { select: { name: true } },
    },
  });

  const createdTransactionIds: string[] = [];

  for (const rule of dueRules) {
    const exchangeRate = await getExchangeRate(rule.currency, rule.user.baseCurrency, true);
    const amountDecimal = rule.amount.toDecimalPlaces(2);
    const amountInBaseCurrency = amountDecimal.mul(exchangeRate).toDecimalPlaces(2);
    const txDescription = `Recurring - ${rule.description || rule.category.name}`;
    const balanceDelta =
      rule.type === TransactionType.INCOME ? amountDecimal : amountDecimal.neg();

    const nextRun = calculateNextRunDate(rule.nextRunDate, rule.frequency);
    const shouldDeactivate = Boolean(rule.endDate && nextRun > rule.endDate);

    const createdTx = await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          userId: rule.userId,
          accountId: rule.accountId,
          categoryId: rule.categoryId,
          amount: amountDecimal,
          currency: rule.currency,
          amountInBaseCurrency,
          exchangeRate,
          type: rule.type,
          description: txDescription,
          date: now,
          isRecurring: true,
        },
      });

      await tx.account.update({
        where: { id: rule.accountId },
        data: {
          balance: {
            increment: balanceDelta,
          },
        },
      });

      await tx.recurringRule.update({
        where: { id: rule.id },
        data: {
          nextRunDate: nextRun,
          ...(shouldDeactivate ? { isActive: false } : {}),
        },
      });

      await tx.notification.create({
        data: {
          userId: rule.userId,
          type: NotificationType.RECURRING_CREATED,
          title: 'Recurring transaction recorded',
          message: `${txDescription} (${rule.currency} ${amountDecimal.toFixed(2)}) was automatically created.`,
        },
      });

      return transaction;
    });

    createdTransactionIds.push(createdTx.id);
  }

  return {
    processedCount: createdTransactionIds.length,
    createdTransactionIds,
  };
}
