import { PrismaClient, TransactionType, AccountType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}> = [
  { name: 'Food', type: TransactionType.EXPENSE, color: '#F97316', icon: 'utensils' },
  { name: 'Transport', type: TransactionType.EXPENSE, color: '#3B82F6', icon: 'car' },
  { name: 'Rent', type: TransactionType.EXPENSE, color: '#8B5CF6', icon: 'home' },
  { name: 'Salary', type: TransactionType.INCOME, color: '#10B981', icon: 'briefcase' },
  { name: 'Shopping', type: TransactionType.EXPENSE, color: '#EC4899', icon: 'shopping-bag' },
  { name: 'Health', type: TransactionType.EXPENSE, color: '#EF4444', icon: 'heart-pulse' },
];

const DEFAULT_CURRENCY_RATES: Array<{
  fromCurrency: string;
  toCurrency: string;
  rate: string;
}> = [
  { fromCurrency: 'USD', toCurrency: 'INR', rate: '83.000000' },
  { fromCurrency: 'EUR', toCurrency: 'INR', rate: '90.000000' },
  { fromCurrency: 'GBP', toCurrency: 'INR', rate: '105.000000' },
  { fromCurrency: 'INR', toCurrency: 'USD', rate: '0.012048' },
  { fromCurrency: 'INR', toCurrency: 'EUR', rate: '0.011111' },
  { fromCurrency: 'INR', toCurrency: 'GBP', rate: '0.009524' },
];

async function main() {
  console.log('[Seed] Starting database seed...');

  // 1. Seed test user (idempotent)
  const testUserEmail = 'test@example.com';
  const passwordHash = await bcrypt.hash('Password@123', 10);

  const testUser = await prisma.user.upsert({
    where: { email: testUserEmail },
    update: {},
    create: {
      name: 'Test User',
      email: testUserEmail,
      passwordHash,
      baseCurrency: 'INR',
    },
  });

  console.log(`[Seed] Test user ready: ${testUser.email} (${testUser.id})`);

  // 2. Seed starter accounts for the test user
  const starterAccounts: Array<{
    name: string;
    type: AccountType;
    balance: string;
    currency: string;
  }> = [
    { name: 'Cash', type: AccountType.CASH, balance: '5000.00', currency: 'INR' },
    { name: 'HDFC Bank', type: AccountType.BANK, balance: '50000.00', currency: 'INR' },
    { name: 'UPI', type: AccountType.UPI, balance: '10000.00', currency: 'INR' },
  ];

  for (const acc of starterAccounts) {
    await prisma.account.upsert({
      where: {
        userId_name: {
          userId: testUser.id,
          name: acc.name,
        },
      },
      update: {},
      create: {
        userId: testUser.id,
        name: acc.name,
        type: acc.type,
        balance: acc.balance,
        currency: acc.currency,
        isActive: true,
      },
    });
  }

  console.log(`[Seed] Starter accounts ready (${starterAccounts.length})`);

  // 3. Seed default categories (global system defaults with userId = null)
  for (const cat of DEFAULT_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: {
        userId: null,
        name: cat.name,
        type: cat.type,
      },
    });

    if (existing) {
      await prisma.category.update({
        where: { id: existing.id },
        data: {
          color: cat.color,
          icon: cat.icon,
          isDefault: true,
        },
      });
    } else {
      await prisma.category.create({
        data: {
          userId: null,
          name: cat.name,
          type: cat.type,
          color: cat.color,
          icon: cat.icon,
          isDefault: true,
        },
      });
    }
  }

  console.log(`[Seed] Default categories ready (${DEFAULT_CATEGORIES.length})`);

  // 4. Seed baseline currency rates
  for (const fx of DEFAULT_CURRENCY_RATES) {
    await prisma.currencyRate.upsert({
      where: {
        fromCurrency_toCurrency: {
          fromCurrency: fx.fromCurrency,
          toCurrency: fx.toCurrency,
        },
      },
      update: { rate: fx.rate },
      create: {
        fromCurrency: fx.fromCurrency,
        toCurrency: fx.toCurrency,
        rate: fx.rate,
      },
    });
  }

  console.log(`[Seed] Currency rates ready (${DEFAULT_CURRENCY_RATES.length})`);
  console.log('[Seed] Completed successfully.');
}

main()
  .catch((error) => {
    console.error('[Seed] Failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
