import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, AlertTriangle } from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency, toInputDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { budgetFormSchema, type BudgetFormValues } from '@/schemas/budget.schema';
import { BudgetCard } from '@/components/BudgetCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { StatCardSkeleton } from '@/components/ui/loader';
import type { ApiSuccessResponse, BudgetWithUsage, Category } from '@/types/api';

export function BudgetsPage() {
  const queryClient = useQueryClient();
  const { user, displayCurrency } = useAuthStore();
  const currency = user?.baseCurrency || displayCurrency;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetWithUsage | null>(null);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<BudgetWithUsage[]>>('/budgets');
      return data.data;
    },
  });

  const alertsQuery = useQuery({
    queryKey: ['budget-alerts'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<BudgetWithUsage[]>>('/budgets/alerts');
      return data.data;
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories-expense'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<Category[]>>('/categories?type=EXPENSE');
      return data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: {
      categoryId: '',
      amount: '',
      period: 'MONTHLY',
      startDate: toInputDate(),
      endDate: '',
      alertThreshold: '80',
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['budget-alerts'] });
  };

  const createMutation = useMutation({
    mutationFn: async (values: BudgetFormValues) => {
      await api.post('/budgets', {
        categoryId: values.categoryId,
        amount: values.amount,
        period: values.period,
        startDate: values.startDate,
        ...(values.endDate ? { endDate: values.endDate } : {}),
        alertThreshold: Number(values.alertThreshold),
      });
    },
    onSuccess: () => {
      toast.success('Budget created');
      invalidate();
      setModalOpen(false);
    },
    onError: (err) => toast.error('Failed to create budget', getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: BudgetFormValues }) => {
      await api.put(`/budgets/${id}`, {
        categoryId: values.categoryId,
        amount: values.amount,
        period: values.period,
        startDate: values.startDate,
        endDate: values.endDate || null,
        alertThreshold: Number(values.alertThreshold),
      });
    },
    onSuccess: () => {
      toast.success('Budget updated');
      invalidate();
      setEditingBudget(null);
      setModalOpen(false);
    },
    onError: (err) => toast.error('Failed to update budget', getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/budgets/${id}`);
    },
    onSuccess: () => {
      toast.success('Budget deleted');
      invalidate();
    },
    onError: (err) => toast.error('Failed to delete budget', getApiErrorMessage(err)),
  });

  function openCreateModal() {
    setEditingBudget(null);
    reset({
      categoryId: categoriesQuery.data?.[0]?.id ?? '',
      amount: '',
      period: 'MONTHLY',
      startDate: toInputDate(),
      endDate: '',
      alertThreshold: '80',
    });
    setModalOpen(true);
  }

  function openEditModal(budget: BudgetWithUsage) {
    setEditingBudget(budget);
    reset({
      categoryId: budget.categoryId,
      amount: budget.amount,
      period: budget.period,
      startDate: toInputDate(budget.startDate),
      endDate: budget.endDate ? toInputDate(budget.endDate) : '',
      alertThreshold: String(budget.alertThreshold),
    });
    setModalOpen(true);
  }

  function onSubmit(values: BudgetFormValues) {
    if (editingBudget) {
      updateMutation.mutate({ id: editingBudget.id, values });
    } else {
      createMutation.mutate(values);
    }
  }

  const budgets = budgetsQuery.data ?? [];
  const alerts = alertsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Budgets
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Set spending limits per category and track real-time budget usage
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Create Budget
        </Button>
      </div>

      {/* Budget Alerts Section */}
      {alerts.length > 0 && (
        <Card className="border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                  Budget Alerts ({alerts.length})
                </h2>
                <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-300">
                  {alerts.map((a) => (
                    <li key={a.id}>
                      <strong>{a.category?.name}</strong> is at{' '}
                      <strong>{a.percentageUsed.toFixed(1)}%</strong> (
                      {formatCurrency(a.spent, currency)} / {formatCurrency(a.amount, currency)})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Budgets Grid */}
      {budgetsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : budgets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No budgets yet. Create your first budget to monitor spending limits.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              currency={currency}
              onEdit={openEditModal}
              onDelete={(b) => {
                if (window.confirm(`Delete budget for ${b.category?.name}?`)) {
                  deleteMutation.mutate(b.id);
                }
              }}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
        title={editingBudget ? 'Edit Budget' : 'Create Budget'}
        description="Track spending against a category limit."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Select label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
            <option value="">Select category</option>
            {(categoriesQuery.data ?? []).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Limit Amount (${currency})`}
              type="number"
              step="0.01"
              placeholder="10000"
              error={errors.amount?.message}
              {...register('amount')}
            />
            <Select label="Period" error={errors.period?.message} {...register('period')}>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              error={errors.startDate?.message}
              {...register('startDate')}
            />
            <Input
              label="End Date (optional)"
              type="date"
              error={errors.endDate?.message}
              {...register('endDate')}
            />
          </div>

          <Input
            label="Alert Threshold (%)"
            type="number"
            min={1}
            max={100}
            error={errors.alertThreshold?.message}
            {...register('alertThreshold')}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setModalOpen(false);
                setEditingBudget(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending || updateMutation.isPending}>
              {editingBudget ? 'Update Budget' : 'Create Budget'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
