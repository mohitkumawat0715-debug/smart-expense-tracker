import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Play, Pause, Trash2, Repeat } from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, toInputDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/loader';
import type { Account, ApiSuccessResponse, Category, RecurringRule } from '@/types/api';

const recurringFormSchema = z.object({
  accountId: z.string().uuid('Select an account'),
  categoryId: z.string().uuid('Select a category'),
  type: z.enum(['EXPENSE', 'INCOME']),
  amount: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && parseFloat(v) > 0, {
      message: 'Enter a valid positive amount',
    }),
  currency: z.string().trim().length(3),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
  startDate: z.string().min(1, 'Start date is required'),
  description: z.string().trim().max(255),
});

type RecurringFormValues = z.infer<typeof recurringFormSchema>;

export function RecurringPage() {
  const queryClient = useQueryClient();
  const { user, displayCurrency } = useAuthStore();
  const defaultCurrency = user?.baseCurrency || displayCurrency;
  const [modalOpen, setModalOpen] = useState(false);

  const rulesQuery = useQuery({
    queryKey: ['recurring-rules'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<RecurringRule[]>>('/recurring');
      return data.data;
    },
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<Account[]>>('/accounts');
      return data.data;
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<Category[]>>('/categories');
      return data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues: {
      accountId: '',
      categoryId: '',
      type: 'EXPENSE',
      amount: '',
      currency: defaultCurrency,
      frequency: 'MONTHLY',
      startDate: toInputDate(),
      description: '',
    },
  });

  const watchedType = watch('type');
  const filteredCategories = (categoriesQuery.data ?? []).filter((c) => c.type === watchedType);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
  };

  const createMutation = useMutation({
    mutationFn: async (values: RecurringFormValues) => {
      await api.post('/recurring', values);
    },
    onSuccess: () => {
      toast.success('Recurring rule created');
      invalidate();
      setModalOpen(false);
    },
    onError: (err) => toast.error('Failed to create rule', getApiErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await api.put(`/recurring/${id}`, { isActive });
    },
    onSuccess: () => {
      toast.success('Recurring rule updated');
      invalidate();
    },
    onError: (err) => toast.error('Update failed', getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/recurring/${id}`);
    },
    onSuccess: () => {
      toast.success('Recurring rule deleted');
      invalidate();
    },
    onError: (err) => toast.error('Delete failed', getApiErrorMessage(err)),
  });

  const runNowMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<
        ApiSuccessResponse<{ processedCount: number; createdTransactionIds: string[] }>
      >('/recurring/run-now');
      return data.data;
    },
    onSuccess: (res) => {
      toast.success(
        'Recurring job executed',
        `Processed ${res.processedCount} due rule(s).`
      );
      invalidate();
    },
    onError: (err) => toast.error('Run failed', getApiErrorMessage(err)),
  });

  function openCreateModal() {
    reset({
      accountId: accountsQuery.data?.[0]?.id ?? '',
      categoryId: categoriesQuery.data?.find((c) => c.type === 'EXPENSE')?.id ?? '',
      type: 'EXPENSE',
      amount: '',
      currency: defaultCurrency,
      frequency: 'MONTHLY',
      startDate: toInputDate(),
      description: '',
    });
    setModalOpen(true);
  }

  const rules = rulesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Recurring Rules
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Automate rent, subscriptions, bills, and salary entries on a schedule
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => runNowMutation.mutate()}
            isLoading={runNowMutation.isPending}
          >
            <Play className="h-4 w-4" />
            Run Due Now
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Recurring
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {rulesQuery.isLoading ? (
            <TableSkeleton rows={4} />
          ) : rules.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Repeat className="h-8 w-8 text-slate-400" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No recurring rules yet. Add rent, Netflix, or salary to automate them.
              </p>
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Add Recurring Rule
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="pb-3 font-medium">Description</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Frequency</th>
                    <th className="pb-3 font-medium">Next Run</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 text-right font-medium">Amount</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 font-medium text-slate-900 dark:text-slate-100">
                        {rule.description || rule.category?.name || 'Recurring Entry'}
                      </td>
                      <td className="py-3.5">
                        <Badge variant="default">{rule.category?.name ?? '-'}</Badge>
                      </td>
                      <td className="py-3.5">
                        <Badge variant="info">{rule.frequency}</Badge>
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-xs text-slate-500">
                        {formatDate(rule.nextRunDate)}
                      </td>
                      <td className="py-3.5">
                        <Badge variant={rule.isActive ? 'success' : 'warning'}>
                          {rule.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-right font-semibold">
                        {rule.type === 'INCOME' ? '+' : '-'}
                        {formatCurrency(rule.amount, rule.currency)}
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title={rule.isActive ? 'Pause rule' : 'Resume rule'}
                            onClick={() =>
                              toggleMutation.mutate({ id: rule.id, isActive: !rule.isActive })
                            }
                          >
                            {rule.isActive ? (
                              <Pause className="h-4 w-4 text-amber-500" />
                            ) : (
                              <Play className="h-4 w-4 text-emerald-600" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete rule"
                            onClick={() => {
                              if (window.confirm('Delete this recurring rule?')) {
                                deleteMutation.mutate(rule.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-rose-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Recurring Rule"
        description="Automatically create transactions on your chosen schedule."
      >
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" error={errors.type?.message} {...register('type')}>
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
            <Select label="Frequency" error={errors.frequency?.message} {...register('frequency')}>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </Select>
          </div>

          <Input
            label="Description"
            placeholder="e.g. House Rent, Netflix, Monthly Salary"
            error={errors.description?.message}
            {...register('description')}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              placeholder="0.00"
              error={errors.amount?.message}
              {...register('amount')}
            />
            <Input
              label="Start Date"
              type="date"
              error={errors.startDate?.message}
              {...register('startDate')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Account" error={errors.accountId?.message} {...register('accountId')}>
              <option value="">Select account</option>
              {(accountsQuery.data ?? []).map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
            <Select
              label="Category"
              error={errors.categoryId?.message}
              {...register('categoryId')}
            >
              <option value="">Select category</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              Save Rule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
