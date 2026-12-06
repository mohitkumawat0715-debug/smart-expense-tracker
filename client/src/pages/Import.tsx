import { useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UploadCloud, FileSpreadsheet, Receipt, Download, CheckCircle2 } from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { CsvImportResponse, ReceiptImportResponse } from '@/types/api';

export function ImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, displayCurrency } = useAuthStore();
  const currency = user?.baseCurrency || displayCurrency;

  const [isDragging, setIsDragging] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvResult, setCsvResult] = useState<CsvImportResponse | null>(null);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptResult, setReceiptResult] = useState<ReceiptImportResponse | null>(null);

  const invalidateAfterImport = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['transactions-summary'] });
    queryClient.invalidateQueries({ queryKey: ['transactions-recent'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
  };

  const csvMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post<CsvImportResponse>('/import/csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: (data) => {
      setCsvResult(data);
      invalidateAfterImport();
      toast.success('CSV Import Complete', `Imported ${data.imported}, skipped ${data.skipped}`);
    },
    onError: (err) => toast.error('CSV Import Failed', getApiErrorMessage(err)),
  });

  const receiptMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('receipt', file);
      const { data } = await api.post<ReceiptImportResponse>('/import/receipt', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: (data) => {
      setReceiptResult(data);
      invalidateAfterImport();
      toast.success('Receipt Parsed', `Created transaction for ${data.ocrResult.merchant}`);
    },
    onError: (err) => toast.error('Receipt OCR Failed', getApiErrorMessage(err)),
  });

  async function handleDownloadTemplate() {
    try {
      const response = await api.get<Blob>('/import/template', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transactions-template.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Could not download template', getApiErrorMessage(err));
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setCsvFile(dropped);
      setCsvResult(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Import Transactions
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bulk import bank statements via CSV or scan receipts with OCR auto-categorization
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* CSV Drag & Drop Card */}
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                CSV Bulk Import
              </CardTitle>
              <CardDescription className="mt-1">
                Columns: date, description, amount, type, category (optional)
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
              <Download className="h-3.5 w-3.5" />
              Template
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors',
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50'
              )}
            >
              <UploadCloud className="h-10 w-10 text-emerald-600" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                {csvFile ? csvFile.name : 'Drag & drop your .csv file here'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Max file size 5MB</p>
              <label className="mt-4 inline-flex cursor-pointer items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50">
                Browse CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCsvFile(f);
                      setCsvResult(null);
                    }
                  }}
                />
              </label>
            </div>

            <Button
              className="w-full"
              disabled={!csvFile}
              isLoading={csvMutation.isPending}
              onClick={() => csvFile && csvMutation.mutate(csvFile)}
            >
              Upload &amp; Import CSV
            </Button>

            {csvResult && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">Imported: {csvResult.imported}</Badge>
                  <Badge variant={csvResult.skipped > 0 ? 'warning' : 'default'}>
                    Skipped: {csvResult.skipped}
                  </Badge>
                </div>

                {csvResult.preview.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="pb-1.5">Date</th>
                          <th className="pb-1.5">Description</th>
                          <th className="pb-1.5">Category</th>
                          <th className="pb-1.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {csvResult.preview.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5">{row.date}</td>
                            <td className="py-1.5">{row.description}</td>
                            <td className="py-1.5">
                              <Badge variant="info">{row.category}</Badge>
                            </td>
                            <td className="py-1.5 text-right font-medium">
                              {formatCurrency(row.amount, row.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {csvResult.errors.length > 0 && (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                    <p className="font-semibold">Skipped Rows:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {csvResult.errors.slice(0, 5).map((err, i) => (
                        <li key={i}>
                          Row {err.row}: {err.errors.join(', ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Receipt OCR Upload Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              Receipt OCR Upload
            </CardTitle>
            <CardDescription>
              Upload a JPG or PNG receipt to extract items and auto-log an expense
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 p-8 text-center">
              <Receipt className="h-10 w-10 text-emerald-600" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                {receiptFile ? receiptFile.name : 'Select a receipt image (.jpg, .png)'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Max file size 5MB</p>
              <label className="mt-4 inline-flex cursor-pointer items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50">
                Choose Receipt
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setReceiptFile(f);
                      setReceiptResult(null);
                    }
                  }}
                />
              </label>
            </div>

            <Button
              className="w-full"
              disabled={!receiptFile}
              isLoading={receiptMutation.isPending}
              onClick={() => receiptFile && receiptMutation.mutate(receiptFile)}
            >
              Scan Receipt with OCR
            </Button>

            {receiptResult && (
              <div className="space-y-3 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    OCR Extracted &amp; Saved
                  </span>
                  <Badge variant="success">{receiptResult.ocrResult.suggestedCategory}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-slate-500">Merchant</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {receiptResult.ocrResult.merchant}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Date</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {receiptResult.ocrResult.date}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 border-t border-emerald-200/70 dark:border-emerald-900 pt-2 text-xs">
                  {receiptResult.ocrResult.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-slate-700 dark:text-slate-300">
                      <span>{item.name}</span>
                      <span>{formatCurrency(item.amount, currency)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-1 font-bold text-slate-900 dark:text-slate-100">
                    <span>Total</span>
                    <span>{formatCurrency(receiptResult.ocrResult.total, currency)}</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    toast.success('Confirmed', 'Receipt transaction is live in your ledger.');
                    navigate('/transactions');
                  }}
                >
                  Confirm &amp; View in Transactions
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
