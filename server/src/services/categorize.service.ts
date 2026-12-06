import { Category, TransactionType, UserCategoryRule } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { mlPredictCategory } from './ml.stub';

export interface GlobalKeywordRule {
  categoryName: string;
  aliases: string[];
  type: TransactionType;
  keywords: string[];
}

export interface PredictCategoryResult {
  predictedCategory: string;
  categoryId: string | null;
  confidence: number;
  ruleMatched: boolean;
  source: 'user_rule' | 'global_rule' | 'ml_stub';
  model: string | null;
}

/**
 * Priority-ordered global keyword rules with unit-test style expectations.
 */
export const GLOBAL_KEYWORD_RULES: GlobalKeywordRule[] = [
  // Test: "Swiggy Order #9821" -> Food | "Starbucks Coffee" -> Food | "Dominos Pizza" -> Food
  {
    categoryName: 'Food',
    aliases: ['Food'],
    type: TransactionType.EXPENSE,
    keywords: [
      'swiggy',
      'zomato',
      'dominos',
      'pizza',
      'mcdonald',
      'restaurant',
      'cafe',
      'starbucks',
      'food',
    ],
  },
  // Test: "Uber Ride to Airport" -> Transport | "HP Petrol Pump" -> Transport | "IRCTC Ticket" -> Transport
  {
    categoryName: 'Transport',
    aliases: ['Transport'],
    type: TransactionType.EXPENSE,
    keywords: [
      'uber',
      'ola',
      'rapido',
      'petrol',
      'diesel',
      'metro',
      'bus',
      'train',
      'irctc',
      'fuel',
    ],
  },
  // Test: "Amazon Pay Order" -> Shopping | "Flipkart Big Billion" -> Shopping | "Decathlon Gear" -> Shopping
  {
    categoryName: 'Shopping',
    aliases: ['Shopping'],
    type: TransactionType.EXPENSE,
    keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'shopping', 'mall', 'decathlon'],
  },
  // Test: "Netflix Monthly Plan" -> Entertainment | "PVR Cinemas" -> Entertainment | "YouTube Premium" -> Entertainment
  {
    categoryName: 'Entertainment',
    aliases: ['Entertainment'],
    type: TransactionType.EXPENSE,
    keywords: ['netflix', 'spotify', 'prime', 'hotstar', 'movie', 'pvr', 'youtube premium'],
  },
  // Test: "Apollo Pharmacy" -> Health | "1mg Medicines" -> Health | "City Hospital Clinic" -> Health
  {
    categoryName: 'Health',
    aliases: ['Health'],
    type: TransactionType.EXPENSE,
    keywords: ['apollo', 'pharmacy', 'medplus', 'doctor', 'hospital', 'clinic', '1mg'],
  },
  // Test: "House Rent Dec" -> Rent & Bills | "Jio Fiber WiFi" -> Rent & Bills | "Electricity Bill" -> Rent & Bills
  {
    categoryName: 'Rent & Bills',
    aliases: ['Rent & Bills', 'Rent'],
    type: TransactionType.EXPENSE,
    keywords: ['rent', 'electricity', 'wifi', 'jio', 'airtel', 'recharge', 'bill', 'landlord'],
  },
  // Test: "Monthly Salary Credited" -> Salary / Income | "Upwork Freelance Payout" -> Salary / Income
  {
    categoryName: 'Salary / Income',
    aliases: ['Salary / Income', 'Salary'],
    type: TransactionType.INCOME,
    keywords: ['salary', 'freelance', 'upwork', 'fiverr', 'credited', 'payroll'],
  },
  // Test: "Udemy Node Course" -> Education | "College Semester Fees" -> Education
  {
    categoryName: 'Education',
    aliases: ['Education'],
    type: TransactionType.EXPENSE,
    keywords: ['udemy', 'coursera', 'college', 'school', 'fees', 'book'],
  },
];

const STOP_WORDS = new Set([
  'upi',
  'pos',
  'imps',
  'neft',
  'rtgs',
  'txn',
  'payment',
  'paid',
  'order',
  'purchase',
  'from',
  'with',
  'for',
  'the',
  'and',
]);

/**
 * Normalizes a transaction description: lowercase, trim, strip special characters, collapse spaces.
 * Test: "  SWIGGY*Order #123! " -> "swiggy order 123"
 */
export function normalizeDescription(description: string): string {
  return description
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts a compact, stable keyword for UserCategoryRule learning.
 * Test: "UPI-LOCALCAFE-9921" -> "localcafe"
 */
export function extractLearningKeyword(description: string): string {
  const normalized = normalizeDescription(description);
  const meaningfulTokens = normalized
    .split(' ')
    .filter((token) => token.length >= 2 && !/^\d+$/.test(token) && !STOP_WORDS.has(token));

  if (meaningfulTokens.length === 0) {
    return normalized.slice(0, 100);
  }

  return meaningfulTokens.slice(0, 3).join(' ').slice(0, 100);
}

/**
 * Synchronous keyword matcher against GLOBAL_KEYWORD_RULES in priority order.
 */
export function matchGlobalKeywordRule(description: string): GlobalKeywordRule | null {
  const normalized = normalizeDescription(description);
  if (!normalized) {
    return null;
  }

  for (const rule of GLOBAL_KEYWORD_RULES) {
    for (const keyword of rule.keywords) {
      if (normalized.includes(keyword)) {
        return rule;
      }
    }
  }

  return null;
}

async function findMatchingUserRule(
  userId: string,
  normalizedDescription: string
): Promise<(UserCategoryRule & { category: Category }) | null> {
  if (!normalizedDescription) {
    return null;
  }

  const rules = await prisma.userCategoryRule.findMany({
    where: { userId },
    include: { category: true },
  });

  // Match longest/most-specific learned keyword first
  const sortedRules = rules.sort((a, b) => b.keyword.length - a.keyword.length);

  for (const rule of sortedRules) {
    if (normalizedDescription.includes(rule.keyword)) {
      return rule;
    }
  }

  return null;
}

async function resolveOrCreateCategoryByName(
  userId: string,
  categoryName: string,
  aliases: string[],
  type: TransactionType
): Promise<Category> {
  const candidateNames = Array.from(new Set([categoryName, ...aliases]));

  const existing = await prisma.category.findFirst({
    where: {
      OR: candidateNames.map((name) => ({
        name: { equals: name, mode: 'insensitive' as const },
      })),
      AND: [
        {
          OR: [{ userId }, { userId: null, isDefault: true }],
        },
      ],
    },
    orderBy: [{ userId: 'desc' }, { isDefault: 'desc' }],
  });

  if (existing) {
    return existing;
  }

  return prisma.category.create({
    data: {
      userId,
      name: categoryName,
      type,
      isDefault: false,
    },
  });
}

/**
 * Primary auto-categorization engine:
 * 1) User-specific learned rules (UserCategoryRule)
 * 2) Global keyword rules (priority order)
 * 3) Lightweight ML stub fallback (confidence >= 0.6)
 * 4) Default "Other" category
 */
export async function autoCategorize(
  description: string,
  userId: string,
  preferredType: TransactionType = TransactionType.EXPENSE
): Promise<Category> {
  const normalized = normalizeDescription(description);

  // 1. User-specific custom learned rules take highest priority
  const userRule = await findMatchingUserRule(userId, normalized);
  if (userRule) {
    return userRule.category;
  }

  // 2. Global keyword rules in priority order
  const globalRule = matchGlobalKeywordRule(normalized);
  if (globalRule) {
    return resolveOrCreateCategoryByName(
      userId,
      globalRule.categoryName,
      globalRule.aliases,
      globalRule.type
    );
  }

  // 3. ML Stub fallback (Naive Bayes / TF-IDF simulation)
  const mlResult = mlPredictCategory(normalized);
  if (mlResult.category !== 'Other' && mlResult.confidence >= 0.6) {
    const matchedGlobal = GLOBAL_KEYWORD_RULES.find(
      (r) => r.categoryName === mlResult.category
    );
    return resolveOrCreateCategoryByName(
      userId,
      mlResult.category,
      matchedGlobal?.aliases ?? [mlResult.category],
      matchedGlobal?.type ?? preferredType
    );
  }

  // 4. Default fallback -> "Other"
  return resolveOrCreateCategoryByName(userId, 'Other', ['Other'], preferredType);
}

/**
 * Predicts category with confidence and ruleMatched metadata (for POST /api/categorize/predict).
 */
export async function predictCategory(
  description: string,
  userId: string
): Promise<PredictCategoryResult> {
  const normalized = normalizeDescription(description);

  const userRule = await findMatchingUserRule(userId, normalized);
  if (userRule) {
    return {
      predictedCategory: userRule.category.name,
      categoryId: userRule.category.id,
      confidence: 0.99,
      ruleMatched: true,
      source: 'user_rule',
      model: null,
    };
  }

  const globalRule = matchGlobalKeywordRule(normalized);
  if (globalRule) {
    const category = await resolveOrCreateCategoryByName(
      userId,
      globalRule.categoryName,
      globalRule.aliases,
      globalRule.type
    );
    return {
      predictedCategory: category.name,
      categoryId: category.id,
      confidence: 0.95,
      ruleMatched: true,
      source: 'global_rule',
      model: null,
    };
  }

  const mlResult = mlPredictCategory(normalized);
  return {
    predictedCategory: mlResult.category,
    categoryId: null,
    confidence: mlResult.confidence,
    ruleMatched: false,
    source: 'ml_stub',
    model: mlResult.model,
  };
}

/**
 * Saves a user correction into UserCategoryRule for future auto-categorization.
 */
export async function learnCategoryCorrection(
  userId: string,
  description: string,
  correctCategoryId: string
): Promise<UserCategoryRule & { category: Category }> {
  const category = await prisma.category.findUnique({
    where: { id: correctCategoryId },
  });

  if (!category) {
    throw new AppError('Category not found', 404);
  }

  const isOwned = category.userId === userId;
  const isGlobalDefault = category.userId === null && category.isDefault;
  if (!isOwned && !isGlobalDefault) {
    throw new AppError('Forbidden: Category is not accessible to this user', 403);
  }

  const keyword = extractLearningKeyword(description);
  if (!keyword) {
    throw new AppError('Description does not contain a learnable keyword', 400);
  }

  return prisma.userCategoryRule.upsert({
    where: {
      userId_keyword: {
        userId,
        keyword,
      },
    },
    update: {
      categoryId: correctCategoryId,
    },
    create: {
      userId,
      keyword,
      categoryId: correctCategoryId,
    },
    include: {
      category: true,
    },
  });
}
