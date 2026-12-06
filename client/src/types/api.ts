export type TransactionType = 'INCOME' | 'EXPENSE';
export type AccountType = 'CASH' | 'BANK' | 'CARD' | 'UPI' | 'WALLET';
export type BudgetPeriod = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface User {
  id: string;
  name: string;
  email: string;
  baseCurrency: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface ApiSuccessResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: PaginationMeta;
  message?: string;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  balance: string;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  userId: string | null;
  name: string;
  type: TransactionType;
  color: string | null;
  icon: string | null;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string;
  amount: string;
  currency: string;
  amountInBaseCurrency: string;
  exchangeRate: string;
  type: TransactionType;
  description: string | null;
  date: string;
  notes: string | null;
  receiptUrl: string | null;
  isRecurring: boolean;
  createdAt: string;
  account?: {
    id: string;
    name: string;
    type: AccountType;
    currency: string;
  };
  category?: {
    id: string;
    name: string;
    type: TransactionType;
    color: string | null;
    icon: string | null;
  };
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

export interface TransactionSummary {
  totalIncome: string;
  totalExpense: string;
  balance: string;
  baseCurrency: string;
  byCategory: CategoryBreakdownItem[];
}

export interface BudgetWithUsage {
  id: string;
  userId: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    type: TransactionType;
    color: string | null;
    icon: string | null;
  };
  amount: string;
  period: BudgetPeriod;
  startDate: string;
  endDate: string | null;
  effectiveEndDate: string;
  alertThreshold: number;
  spent: string;
  remaining: string;
  percentageUsed: number;
  isOverBudget: boolean;
}

export interface CurrencyRate {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  updatedAt: string;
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

export interface CsvImportRowError {
  row: number;
  raw: Record<string, string>;
  errors: string[];
}

export interface CsvImportResponse {
  success: boolean;
  imported: number;
  skipped: number;
  errors: CsvImportRowError[];
  preview: CsvImportPreviewItem[];
}

export interface OcrReceiptResult {
  merchant: string;
  date: string;
  total: number;
  items: Array<{ name: string; amount: number }>;
  suggestedCategory: string;
  sourceFile: string;
}

export interface ReceiptImportResponse {
  success: boolean;
  ocrResult: OcrReceiptResult;
  transactionCreated: Transaction;
}

export interface PredictCategoryResponse {
  success: boolean;
  predictedCategory: string;
  confidence: number;
  ruleMatched: boolean;
}

export interface DailyBreakdownPoint {
  date: string;
  income: number;
  expense: number;
}

export interface MonthlyReport {
  year: number;
  month: number;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
  previousMonth: {
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    savingsRate: number;
  };
  dailyBreakdown: DailyBreakdownPoint[];
}

export interface CategoryReportItem {
  categoryId: string;
  categoryName: string;
  color: string | null;
  total: number;
  percentage: number;
  count: number;
  vsLastMonthPercent: number | null;
}

export interface CashflowReportItem {
  month: string;
  yearMonth: string;
  income: number;
  expense: number;
  savings: number;
}

export interface BudgetBurnItem {
  budgetId: string;
  categoryName: string;
  period: BudgetPeriod;
  budgetAmount: number;
  spent: number;
  remaining: number;
  percentageUsed: number;
  dailyBurnRate: number;
  remainingPerDay: number;
  projectedOverspend: boolean;
  daysLeft: number;
}

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type NotificationType = 'BUDGET_ALERT' | 'RECURRING_CREATED' | 'INFO';

export interface RecurringRule {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string;
  type: TransactionType;
  amount: string;
  currency: string;
  frequency: Frequency;
  nextRunDate: string;
  endDate: string | null;
  isActive: boolean;
  description: string | null;
  account?: { id: string; name: string; type: AccountType; currency: string };
  category?: { id: string; name: string; type: TransactionType; color: string | null; icon: string | null };
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
