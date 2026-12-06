import fs from 'fs';
import csvParser from 'csv-parser';
import { Prisma, Transaction, TransactionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { getExchangeRate } from './currency.service';
import { OcrReceiptResult, parseReceipt } from './ocr.service';
import { autoCategorize } from './categorize.service';
import {
  CsvImportBodyInput,
  csvRowSchema,
  ReceiptImportBodyInput,
} from '../schemas/import.schema';

export interface CsvImportRowError {
  row: number;
  raw: Record<string, string>;
  errors: string[];
}

export interface CsvImportPreviewItem {
  date: string;
  description: string;
  amount: string;
  currency: string;
  amountInBaseCurrency: string;
  type: TransactionType;
  category: string;
}

export interface CsvImportResult {
  imported: number;
  skipped: number;
  errors: CsvImportRowError[];
  preview: CsvImportPreviewItem[];
}

export interface ReceiptImportResult {
  ocrResult: OcrReceiptResult;
  transactionCreated: Transaction;
}

function parseCsvFile(filePath: string): Promise<Array<Record<string, string>>> {
  return new Promise((resolve, reject) => {
    const rows: Array<Record<string, string>> = [];
    fs.createReadStream(filePath)
      .pipe(
        csvParser({
          mapHeaders: ({ header }) => header.trim().toLowerCase(),
        })
      )
      .on('data', (row: Record<string, string>) => {
        rows.push(row);
      })
      .on('end', () => resolve(rows))
      .on('error', (err: Error) => reject(err));
  });
}

async function resolveTargetAccount(
  userId: string,
  accountId?: string
): Promise<{ id: string; currency: string }> {
  if (accountId) {
    const account = await prisma.account.findUnique({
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

  const defaultAccount = await prisma.account.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true, currency: true },
  });

  if (!defaultAccount) {
    throw new AppError(
      'No active account found. Create an account first or specify accountId.',
      400
    );
  }

  return defaultAccount;
}

async function resolveOrCreateCategoryId(
  userId: string,
  categoryName: string,
  type: TransactionType,
  cache: Map<string, string>
): Promise<string> {
  const cacheKey = `${categoryName.toLowerCase()}::${type}`;
  const cachedId = cache.get(cacheKey);
  if (cachedId) {
    return cachedId;
  }

  const existing = await prisma.category.findFirst({
    where: {
      name: { equals: categoryName, mode: 'insensitive' },
      type,
      OR: [{ userId }, { userId: null, isDefault: true }],
    },
    select: { id: true },
  });

  if (existing) {
    cache.set(cacheKey, existing.id);
    return existing.id;
  }

  const created = await prisma.category.create({
    data: {
      userId,
      name: categoryName,
      type,
      isDefault: false,
    },
    select: { id: true },
  });

  cache.set(cacheKey, created.id);
  return created.id;
}

export async function importTransactionsFromCsv(
  userId: string,
  userBaseCurrency: string,
  filePath: string,
  options: CsvImportBodyInput
): Promise<CsvImportResult> {
  const account = await resolveTargetAccount(userId, options.accountId);
  const defaultCurrency = options.currency ?? account.currency ?? userBaseCurrency;

  let rawRows: Array<Record<string, string>>;
  try {
    rawRows = await parseCsvFile(filePath);
  } catch (err) {
    throw new AppError(
      `Failed to parse CSV file: ${err instanceof Error ? err.message : 'Invalid CSV'}`,
      400
    );
  }

  const errors: CsvImportRowError[] = [];
  const validRowsToInsert: Prisma.TransactionCreateManyInput[] = [];
  const preview: CsvImportPreviewItem[] = [];
  const categoryCache = new Map<string, string>();
  const rateCache = new Map<string, Prisma.Decimal>();

  let netBalanceDelta = new Prisma.Decimal(0);

  for (let idx = 0; idx < rawRows.length; idx += 1) {
    const rowNumber = idx + 2; // 1-indexed header + row offset
    const raw = rawRows[idx];

    try {
      const parsed = csvRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push({
          row: rowNumber,
          raw,
          errors: parsed.error.errors.map(
            (issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`
          ),
        });
        continue;
      }

      const row = parsed.data;
      let categoryId: string;
      let resolvedCategoryName: string;

      if (row.category && row.category.length > 0) {
        resolvedCategoryName = row.category;
        categoryId = await resolveOrCreateCategoryId(
          userId,
          resolvedCategoryName,
          row.type,
          categoryCache
        );
      } else {
        const autoCategory = await autoCategorize(row.description, userId, row.type);
        categoryId = autoCategory.id;
        resolvedCategoryName = autoCategory.name;
      }

      const rowCurrency = row.currency && row.currency.length === 3 ? row.currency : defaultCurrency;
      let exchangeRate = rateCache.get(rowCurrency);
      if (!exchangeRate) {
        exchangeRate = await getExchangeRate(rowCurrency, userBaseCurrency, true);
        rateCache.set(rowCurrency, exchangeRate);
      }

      const amountDecimal = new Prisma.Decimal(row.amount).toDecimalPlaces(2);
      const amountInBaseCurrency = amountDecimal.mul(exchangeRate).toDecimalPlaces(2);

      validRowsToInsert.push({
        userId,
        accountId: account.id,
        categoryId,
        amount: amountDecimal,
        currency: rowCurrency,
        amountInBaseCurrency,
        exchangeRate,
        type: row.type,
        description: row.description,
        date: row.date,
        isRecurring: false,
      });

      netBalanceDelta =
        row.type === TransactionType.INCOME
          ? netBalanceDelta.add(amountDecimal)
          : netBalanceDelta.sub(amountDecimal);

      if (preview.length < 10) {
        preview.push({
          date: row.date.toISOString().split('T')[0],
          description: row.description,
          amount: amountDecimal.toFixed(2),
          currency: rowCurrency,
          amountInBaseCurrency: amountInBaseCurrency.toFixed(2),
          type: row.type,
          category: resolvedCategoryName,
        });
      }
    } catch (rowError) {
      errors.push({
        row: rowNumber,
        raw,
        errors: [rowError instanceof Error ? rowError.message : 'Unexpected row processing error'],
      });
    }
  }

  if (validRowsToInsert.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.transaction.createMany({
        data: validRowsToInsert,
      });

      await tx.account.update({
        where: { id: account.id },
        data: {
          balance: {
            increment: netBalanceDelta,
          },
        },
      });
    });
  }

  return {
    imported: validRowsToInsert.length,
    skipped: errors.length,
    errors,
    preview,
  };
}

export async function importReceiptWithOcr(
  userId: string,
  userBaseCurrency: string,
  filePath: string,
  publicReceiptUrl: string,
  options: ReceiptImportBodyInput
): Promise<ReceiptImportResult> {
  const account = await resolveTargetAccount(userId, options.accountId);
  const ocrResult = await parseReceipt(filePath);

  // Auto-assign category from OCR merchant name using Rules + ML engine
  const matchedCategory = await autoCategorize(
    ocrResult.merchant,
    userId,
    TransactionType.EXPENSE
  );
  const categoryId = matchedCategory.id;

  const txCurrency = options.currency ?? account.currency ?? userBaseCurrency;
  const exchangeRate = await getExchangeRate(txCurrency, userBaseCurrency, true);
  const amountDecimal = new Prisma.Decimal(ocrResult.total.toFixed(2));
  const amountInBaseCurrency = amountDecimal.mul(exchangeRate).toDecimalPlaces(2);

  const itemsNote = ocrResult.items
    .map((item) => `${item.name}: ${item.amount.toFixed(2)}`)
    .join(', ');

  const transactionCreated = await prisma.$transaction(async (tx) => {
    const created = await tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        categoryId,
        amount: amountDecimal,
        currency: txCurrency,
        amountInBaseCurrency,
        exchangeRate,
        type: TransactionType.EXPENSE,
        description: ocrResult.merchant,
        date: new Date(ocrResult.date),
        notes: `OCR Items: ${itemsNote}`,
        receiptUrl: publicReceiptUrl,
        isRecurring: false,
      },
    });

    await tx.account.update({
      where: { id: account.id },
      data: {
        balance: {
          increment: amountDecimal.neg(),
        },
      },
    });

    return created;
  });

  return {
    ocrResult,
    transactionCreated,
  };
}

export function getCsvTemplateContent(): string {
  return [
    'date,description,amount,type,category',
    '2026-12-01,Swiggy Dinner Order,450.00,EXPENSE,',
    '2026-12-02,Uber Ride to Office,220.50,EXPENSE,Transport',
    '2026-12-03,Monthly Salary Credit,85000.00,INCOME,Salary',
    '2026-12-04,Netflix Subscription,649.00,EXPENSE,',
  ].join('\n');
}
