import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { signAccessToken } from '../src/utils/jwt';

const { mockTx, mockPrisma } = vi.hoisted(() => ({
  mockTx: {
    account: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    category: {
      findUnique: vi.fn(),
    },
    currencyRate: {
      findUnique: vi.fn(),
    },
    transaction: {
      create: vi.fn(),
    },
  },
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
    },
    transaction: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../src/utils/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app';

describe('Transactions API (/api/transactions)', () => {
  const app = createApp();
  const userId = '11111111-1111-4111-8111-111111111111';
  const accountId = '22222222-2222-4222-8222-222222222222';
  const categoryId = '33333333-3333-4333-8333-333333333333';
  const authToken = signAccessToken({ userId, email: 'test@example.com' });

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue({
      id: userId,
      name: 'Test User',
      email: 'test@example.com',
      baseCurrency: 'INR',
    });
  });

  it('POST /api/transactions — creates EXPENSE and decrements Account balance atomically', async () => {
    mockPrisma.$transaction.mockImplementationOnce(
      async (callback: (tx: typeof mockTx) => Promise<unknown>) => callback(mockTx)
    );

    mockTx.account.findUnique.mockResolvedValueOnce({
      id: accountId,
      userId,
      currency: 'INR',
    });
    mockTx.category.findUnique.mockResolvedValueOnce({
      id: categoryId,
      userId: null,
      isDefault: true,
    });
    mockTx.transaction.create.mockResolvedValueOnce({
      id: '44444444-4444-4444-8444-444444444444',
      userId,
      accountId,
      categoryId,
      amount: new Prisma.Decimal('500.00'),
      currency: 'INR',
      amountInBaseCurrency: new Prisma.Decimal('500.00'),
      exchangeRate: new Prisma.Decimal('1.000000'),
      type: 'EXPENSE',
      description: 'Swiggy Dinner',
      date: new Date('2026-12-05'),
    });
    mockTx.account.update.mockResolvedValueOnce({ id: accountId, balance: new Prisma.Decimal('4500.00') });

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        accountId,
        categoryId,
        amount: '500.00',
        currency: 'INR',
        type: 'EXPENSE',
        description: 'Swiggy Dinner',
        date: '2026-12-05',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(mockTx.account.update).toHaveBeenCalledTimes(1);

    const updateArg = mockTx.account.update.mock.calls[0][0] as {
      where: { id: string };
      data: { balance: { increment: Prisma.Decimal } };
    };
    expect(updateArg.where.id).toBe(accountId);
    expect(updateArg.data.balance.increment.toFixed(2)).toBe('-500.00');
  });

  it('GET /api/transactions — returns accurate pagination totalPages', async () => {
    mockPrisma.$transaction.mockResolvedValueOnce([
      45,
      [
        {
          id: '44444444-4444-4444-8444-444444444444',
          amount: '250.00',
          currency: 'INR',
          type: 'EXPENSE',
          description: 'Uber Ride',
          date: new Date('2026-12-05'),
        },
      ],
    ]);

    const res = await request(app)
      .get('/api/transactions?page=1&limit=20')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.pagination).toEqual({
      total: 45,
      page: 1,
      limit: 20,
      totalPages: 3,
    });
  });
});
