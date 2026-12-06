import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, Trash2, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/loader';
import { TransactionForm } from '@/components/TransactionForm';
import { cn } from '@/lib/utils';
import type { TransactionFormValues } from '@/schemas/transaction.schema';
import type {
  Account,
  ApiSuccessResponse,
  Category,
  PaginatedResponse,
  Transaction,
} from '@/types/api';

export function TransactionsPage() {
  const queryClient = useQueryClient();
  const { user, displayCurrency, autoCategorizedIds, markAutoCategorized } = useAuthStore();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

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

  const txQuery = useQuery({
    queryKey: ['transactions', page, search, categoryFilter, typeFilter, fromDate, toDate],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
        sortBy: 'date',
        sortOrder: 'desc',
      });
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category', categoryFilter);
      if (typeFilter) params.set('type', typeFilter);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);

      const { data } = await api.get<PaginatedResponse<Transaction>>(
        `/transactions?${params.toString()}`
      );
      return data;
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['transactions-summary'] });
    queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
  };

  const createMutation = useMutation({
    mutationFn: async (values: TransactionFormValues) => {
      const payload = {
        accountId: values.accountId,
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
        amount: values.amount,
        currency: values.currency,
        type: values.type,
        description: values.description,
        date: values.date,
        notes: values.notes || undefined,
      };
      const { data } = await api.post<ApiSuccessResponse<Transaction>>('/transactions', payload);
      return { tx: data.data, wasAuto: !values.categoryId };
    },
    onSuccess: ({ tx, wasAuto }) => {
      if (wasAuto) markAutoCategorized(tx.id);
      toast.success(
        'Transaction added',
        wasAuto ? `Auto-categorized as ${tx.category?.name ?? 'Other'}` : undefined
      );
      invalidateAll();
      setModalOpen(false);
    },
    onError: (err) => toast.error('Failed to add transaction', getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: TransactionFormValues }) => {
      const payload = {
        accountId: values.accountId,
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
        amount: values.amount,
        currency: values.currency,
        type: values.type,
        description: values.description,
        date: values.date,
        notes: values.notes || null,
      };
      const { data } = await api.put<ApiSuccessResponse<Transaction>>(
        `/transactions/${id}`,
        payload
      );
      return data.data;
    },
    onSuccess: () => {
      toast.success('Transaction updated', 'Category preferences saved for future auto-tagging');
      invalidateAll();
      setEditingTx(null);
      setModalOpen(false);
    },
    onError: (err) => toast.error('Failed to update transaction', getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/transactions/${id}`);
    },
    onSuccess: () => {
      toast.success('Transaction deleted');
      invalidateAll();
    },
    onError: (err) => toast.error('Failed to delete transaction', getApiErrorMessage(err)),
  });

  function handleOpenCreate() {
    setEditingTx(null);
    setModalOpen(true);
  }

  function handleOpenEdit(tx: Transaction) {
    setEditingTx(tx);
    setModalOpen(true);
  }

  function handleSubmitForm(values: TransactionFormValues) {
    if (editingTx) {
      updateMutation.mutate({ id: editingTx.id, values });
    } else {
      createMutation.mutate(values);
    }
  }

  const transactions = txQuery.data?.data ?? [];
  const pagination = txQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, and manage all income and expense entries
          </p>
        </div>
        <Button onClick={handleOpenCreate}>
          <Plus className="h-4 w-4" />
          Add Transaction
        </Button>
      </div>

      {/* Filters Card */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search description, notes, or category..."
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {(categoriesQuery.data ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <Select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>

            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          {txQuery.isLoading ? (
            <TableSkeleton rows={6} />
          ) : transactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No transactions match your filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <th className="pb-3 font-medium">Date</th>
                      <th className="pb-3 font-medium">Description</th>
                      <th className="pb-3 font-medium">Category</th>
                      <th className="pb-3 font-medium">Account</th>
                      <th className="pb-3 text-right font-medium">Amount</th>
                      <th className="pb-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {transactions.map((tx) => {
                      const isAuto =
                        autoCategorizedIds.includes(tx.id) ||
                        Boolean(tx.receiptUrl) ||
                        Boolean(tx.notes?.startsWith('OCR Items:'));

                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="whitespace-nowrap py-3.5 text-xs text-slate-500">
                            {formatDate(tx.date)}
                          </td>
                          <td className="py-3.5">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {tx.description || '-'}
                            </p>
                            {tx.notes && (
                              <p className="max-w-xs truncate text-xs text-slate-400">{tx.notes}</p>
                            )}
                          </td>
                          <td className="py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="default">{tx.category?.name ?? 'Other'}</Badge>
                              {isAuto && (
                                <Badge variant="success">
                                  <Sparkles className="h-3 w-3" />
                                  Auto
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-3.5 text-xs text-slate-600 dark:text-slate-300">
                            {tx.account?.name ?? '-'}
                          </td>
                          <td
                            className={cn(
                              'whitespace-nowrap py-3.5 text-right font-semibold',
                              tx.type === 'INCOME'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            )}
                          >
                            {tx.type === 'INCOME' ? '+' : '-'}
                            {formatCurrency(tx.amount, tx.currency)}
                          </td>
                          <td className="whitespace-nowrap py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenEdit(tx)}
                                aria-label="Edit transaction"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (window.confirm('Delete this transaction?')) {
                                    deleteMutation.mutate(tx.id);
                                  }
                                }}
                                aria-label="Delete transaction"
                              >
                                <Trash2 className="h-4 w-4 text-rose-500" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4 text-xs text-slate-500">
                  <span>
                    Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        title={editingTx ? 'Edit Transaction' : 'Add Transaction'}
        description="Leave category blank to use smart Auto-Categorization."
      >
        <TransactionForm
          accounts={accountsQuery.data ?? []}
          categories={categoriesQuery.data ?? []}
          defaultCurrency={user?.baseCurrency || displayCurrency}
          initialTransaction={editingTx}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onSubmit={handleSubmitForm}
          onCancel={() => {
            setModalOpen(false);
            setEditingTx(null);
          }}
        />
      </Modal>
    </div>
  );
}
