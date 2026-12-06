import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPrisma = vi.hoisted(() => ({
  userCategoryRule: {
    findMany: vi.fn(),
  },
  category: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../src/utils/prisma', () => ({
  prisma: mockPrisma,
}));

import { autoCategorize } from '../src/services/categorize.service';
import { mlPredictCategory } from '../src/services/ml.stub';

describe('Auto-Categorization Engine (Rules + ML Stub)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.userCategoryRule.findMany.mockResolvedValue([]);
    mockPrisma.category.findFirst.mockImplementation(
      async (args: { where: { OR: Array<{ name: { equals: string } }> } }) => {
        const name = args.where.OR[0].name.equals;
        return {
          id: `cat-${name.toLowerCase()}`,
          userId: null,
          name,
          type: 'EXPENSE',
          color: '#10b981',
          icon: null,
          isDefault: true,
        };
      }
    );
  });

  it('maps "Swiggy order" to Food', async () => {
    const category = await autoCategorize('Swiggy order', userId);
    expect(category.name).toBe('Food');
  });

  it('maps "Uber ride" to Transport', async () => {
    const category = await autoCategorize('Uber ride', userId);
    expect(category.name).toBe('Transport');
  });

  it('maps unknown description to Other', async () => {
    const category = await autoCategorize('Random unrecognized vendor 9981', userId);
    expect(category.name).toBe('Other');
  });

  it('ML stub predicts Food with high confidence for pizza', () => {
    const prediction = mlPredictCategory('Woodfire Pizza Dinner');
    expect(prediction.category).toBe('Food');
    expect(prediction.confidence).toBeGreaterThanOrEqual(0.9);
    expect(prediction.model).toBe('naive-bayes-stub-v1');
  });
});
