import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { toInputDate } from '@/lib/format';
import {
  transactionFormSchema,
  type TransactionFormValues,
} from '@/schemas/transaction.schema';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { Account, Category, PredictCategoryResponse, Transaction } from '@/types/api';

interface TransactionFormProps {
  accounts: Account[];
  categories: Category[];
  defaultCurrency: string;
  initialTransaction?: Transaction | null;
  isSubmitting?: boolean;
  onSubmit: (values: TransactionFormValues) => void;
  onCancel: () => void;
}

export function TransactionForm({
  accounts,
  categories,
  defaultCurrency,
  initialTransaction,
  isSubmitting,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const [prediction, setPrediction] = useState<{
    category: string;
    confidence: number;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      accountId: initialTransaction?.accountId ?? accounts[0]?.id ?? '',
      categoryId: initialTransaction?.categoryId ?? '',
      amount: initialTransaction?.amount ?? '',
      currency: initialTransaction?.currency ?? defaultCurrency,
      type: initialTransaction?.type ?? 'EXPENSE',
      description: initialTransaction?.description ?? '',
      date: toInputDate(initialTransaction?.date),
      notes: initialTransaction?.notes ?? '',
    },
  });

  const watchedDescription = watch('description');
  const watchedCategory = watch('categoryId');
  const watchedType = watch('type');

  useEffect(() => {
    if (!watchedDescription || watchedDescription.trim().length < 3 || watchedCategory) {
      setPrediction(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.post<PredictCategoryResponse>('/categorize/predict', {
          description: watchedDescription.trim(),
        });
        setPrediction({
          category: data.predictedCategory,
          confidence: Math.round(data.confidence * 100),
        });
      } catch {
        setPrediction(null);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [watchedDescription, watchedCategory]);

  const filteredCategories = categories.filter((c) => c.type === watchedType);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Select label="Type" error={errors.type?.message} {...register('type')}>
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </Select>

        <Input
          label="Date"
          type="date"
          error={errors.date?.message}
          {...register('date')}
        />
      </div>

      <Input
        label="Description"
        placeholder="e.g. Swiggy Dinner, Uber Ride, Monthly Salary"
        error={errors.description?.message}
        {...register('description')}
      />

      {prediction && !watchedCategory && (
        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
          <Badge variant="success">
            <Sparkles className="h-3 w-3" />
            Auto-Detect: {prediction.category} ({prediction.confidence}%)
          </Badge>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Amount"
          type="number"
          step="0.01"
          placeholder="0.00"
          error={errors.amount?.message}
          {...register('amount')}
        />

        <Select label="Currency" error={errors.currency?.message} {...register('currency')}>
          <option value="INR">INR</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select label="Account" error={errors.accountId?.message} {...register('accountId')}>
          <option value="">Select account</option>
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.name} ({acc.currency})
            </option>
          ))}
        </Select>

        <Select label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
          <option value="">Auto-Categorize (Smart)</option>
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
      </div>

      <Input
        label="Notes (optional)"
        placeholder="Additional details..."
        error={errors.notes?.message}
        {...register('notes')}
      />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {initialTransaction ? 'Save Changes' : 'Add Transaction'}
        </Button>
      </div>
    </form>
  );
}
