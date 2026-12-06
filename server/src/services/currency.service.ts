import { CurrencyRate, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { ConvertCurrencyInput } from '../schemas/currency.schema';

export interface CurrencyConversionResult {
  amount: string;
  from: string;
  to: string;
  rate: string;
  convertedAmount: string;
}

export async function listCurrencyRates(): Promise<CurrencyRate[]> {
  return prisma.currencyRate.findMany({
    orderBy: [{ fromCurrency: 'asc' }, { toCurrency: 'asc' }],
  });
}

/**
 * Resolves exchange rate from CurrencyRate table.
 * Checks direct (from -> to), then inverse (to -> from).
 * Returns 1 if currencies match or no rate exists (when fallbackToOne = true).
 */
export async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  fallbackToOne = true
): Promise<Prisma.Decimal> {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();

  if (from === to) {
    return new Prisma.Decimal(1);
  }

  const direct = await prisma.currencyRate.findUnique({
    where: {
      fromCurrency_toCurrency: {
        fromCurrency: from,
        toCurrency: to,
      },
    },
    select: { rate: true },
  });

  if (direct) {
    return direct.rate;
  }

  const inverse = await prisma.currencyRate.findUnique({
    where: {
      fromCurrency_toCurrency: {
        fromCurrency: to,
        toCurrency: from,
      },
    },
    select: { rate: true },
  });

  if (inverse && inverse.rate.gt(0)) {
    return new Prisma.Decimal(1).div(inverse.rate).toDecimalPlaces(6);
  }

  if (fallbackToOne) {
    return new Prisma.Decimal(1);
  }

  throw new AppError(`Exchange rate not found for ${from} -> ${to}`, 404);
}

export async function convertCurrency(
  input: ConvertCurrencyInput
): Promise<CurrencyConversionResult> {
  const amountDecimal = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
  const rate = await getExchangeRate(input.from, input.to, false);
  const converted = amountDecimal.mul(rate).toDecimalPlaces(2);

  return {
    amount: amountDecimal.toFixed(2),
    from: input.from,
    to: input.to,
    rate: rate.toFixed(6),
    convertedAmount: converted.toFixed(2),
  };
}
