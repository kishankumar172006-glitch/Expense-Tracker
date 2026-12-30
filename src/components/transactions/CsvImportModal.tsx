"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import type { CurrencyCode, PaymentMode, TransactionType } from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import {
  guessCsvMapping,
  parseCsv,
  type CsvColumnMapping,
} from "@/lib/csv";
import { PAYMENT_MODE_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import type { SerializedCategory } from "@/lib/queries/transactions";
import { useToast } from "@/components/providers/ToastProvider";

interface PreviewRow {
  rowIndex: number;
  date: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  paymentMode: PaymentMode;
  notes: string;
  valid: boolean;
  error?: string;
}

function normalizeDateString(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(value);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const candidate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    return Number.isNaN(Date.parse(`${candidate}T12:00:00Z`))
      ? null
      : candidate;
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in Indian bank statements)
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(value);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const monthNum = Number(m);
    const dayNum = Number(d);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      const candidate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
      return Number.isNaN(Date.parse(`${candidate}T12:00:00Z`))
        ? null
        : candidate;
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parseNumericAmount(raw: string): number {
  const cleaned = raw.replace(/[₹$€£,\s]/g, "").trim();
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

function inferPaymentMode(raw: string, fallback: PaymentMode): PaymentMode {
  const lower = raw.trim().toLowerCase();
  if (!lower) return fallback;
  if (lower.includes("upi")) return "UPI";
  if (lower.includes("card") || lower.includes("pos") || lower.includes("visa") || lower.includes("master")) return "CARD";
  if (lower.includes("cash") || lower.includes("atm")) return "CASH";
  if (
    lower.includes("net") ||
    lower.includes("neft") ||
    lower.includes("imps") ||
    lower.includes("rtgs") ||
    lower.includes("bank") ||
    lower.includes("transfer")
  ) {
    return "NET_BANKING";
  }
  return fallback;
}

export function CsvImportModal({
  open,
  onClose,
  onImported,
  categories,
  currency,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  categories: SerializedCategory[];
  currency: CurrencyCode;
}) {
  const { showToast } = useToast();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    dateCol: "",
    amountCol: "",
    debitCol: "",
    creditCol: "",
    typeCol: "",
    notesCol: "",
    categoryCol: "",
    paymentModeCol: "",
  });
  const [defaultPaymentMode, setDefaultPaymentMode] =
    useState<PaymentMode>("UPI");
  const [rowOverrides, setRowOverrides] = useState<
    Record<number, { categoryId?: string; paymentMode?: PaymentMode }>
  >({});
  const [importing, setImporting] = useState(false);

  const defaultExpenseCat =
    categories.find((c) => c.type === "EXPENSE" && c.name === "Other")?.id ??
    categories.find((c) => c.type === "EXPENSE")?.id ??
    "";
  const defaultIncomeCat =
    categories.find((c) => c.type === "INCOME" && c.name === "Salary")?.id ??
    categories.find((c) => c.type === "INCOME")?.id ??
    "";

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseCsv(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        showToast({
          title: "Empty CSV file",
          description: "No header or transaction rows found.",
          variant: "error",
        });
        return;
      }
      setHeaders(parsed.headers);
      setRawRows(parsed.rows.slice(0, 1000));
      setMapping(guessCsvMapping(parsed.headers));
      setRowOverrides({});
    };
    reader.readAsText(file);
  }

  function resetState() {
    setHeaders([]);
    setRawRows([]);
    setFileName("");
    setRowOverrides({});
  }

  const previewRows: PreviewRow[] = useMemo(() => {
    if (headers.length === 0) return [];
    const idx = (colName: string) =>
      colName ? headers.indexOf(colName) : -1;

    const dateIdx = idx(mapping.dateCol);
    const amountIdx = idx(mapping.amountCol);
    const debitIdx = idx(mapping.debitCol);
    const creditIdx = idx(mapping.creditCol);
    const typeIdx = idx(mapping.typeCol);
    const notesIdx = idx(mapping.notesCol);
    const categoryIdx = idx(mapping.categoryCol);
    const modeIdx = idx(mapping.paymentModeCol);

    return rawRows.map((cells, i) => {
      const rawDate = dateIdx >= 0 ? (cells[dateIdx] ?? "") : "";
      const normalizedDate = normalizeDateString(rawDate);

      let type: TransactionType = "EXPENSE";
      let amount = Number.NaN;

      if (debitIdx >= 0 || creditIdx >= 0) {
        const debitVal = debitIdx >= 0 ? parseNumericAmount(cells[debitIdx] ?? "") : 0;
        const creditVal = creditIdx >= 0 ? parseNumericAmount(cells[creditIdx] ?? "") : 0;
        if (!Number.isNaN(creditVal) && creditVal > 0) {
          type = "INCOME";
          amount = creditVal;
        } else if (!Number.isNaN(debitVal) && debitVal > 0) {
          type = "EXPENSE";
          amount = debitVal;
        }
      } else if (amountIdx >= 0) {
        const rawAmt = parseNumericAmount(cells[amountIdx] ?? "");
        if (!Number.isNaN(rawAmt) && rawAmt !== 0) {
          if (typeIdx >= 0) {
            const rawType = (cells[typeIdx] ?? "").trim().toLowerCase();
            type =
              rawType.includes("cr") ||
              rawType.includes("inc") ||
              rawType.includes("dep")
                ? "INCOME"
                : "EXPENSE";
            amount = Math.abs(rawAmt);
          } else {
            type = rawAmt > 0 ? "EXPENSE" : "EXPENSE";
            if (rawAmt < 0) {
              type = "EXPENSE";
              amount = Math.abs(rawAmt);
            } else {
              type = "EXPENSE";
              amount = rawAmt;
            }
          }
        }
      }

      if (typeIdx >= 0 && debitIdx < 0 && creditIdx < 0) {
        const rawType = (cells[typeIdx] ?? "").trim().toLowerCase();
        if (
          rawType === "income" ||
          rawType === "credit" ||
          rawType === "cr" ||
          rawType === "deposit"
        ) {
          type = "INCOME";
        } else if (
          rawType === "expense" ||
          rawType === "debit" ||
          rawType === "dr" ||
          rawType === "withdrawal"
        ) {
          type = "EXPENSE";
        }
      }

      const rawNotes = notesIdx >= 0 ? (cells[notesIdx] ?? "").trim() : "";
      const rawCatName =
        categoryIdx >= 0 ? (cells[categoryIdx] ?? "").trim().toLowerCase() : "";
      const matchedCategory = categories.find(
        (c) => c.type === type && c.name.toLowerCase() === rawCatName
      );
      const fallbackCat =
        type === "INCOME" ? defaultIncomeCat : defaultExpenseCat;

      const override = rowOverrides[i];
      const selectedCatId =
        override?.categoryId ?? matchedCategory?.id ?? fallbackCat;
      const selectedMode =
        override?.paymentMode ??
        (modeIdx >= 0
          ? inferPaymentMode(cells[modeIdx] ?? "", defaultPaymentMode)
          : inferPaymentMode(rawNotes, defaultPaymentMode));

      let error: string | undefined;
      if (!normalizedDate) error = "Invalid date";
      else if (Number.isNaN(amount) || amount <= 0) error = "Invalid amount";
      else if (!selectedCatId) error = "No matching category";

      return {
        rowIndex: i,
        date: normalizedDate ?? rawDate,
        type,
        amount: Number.isNaN(amount) ? 0 : Number(amount.toFixed(2)),
        categoryId: selectedCatId,
        paymentMode: selectedMode,
        notes: rawNotes.slice(0, 500),
        valid: !error,
        error,
      };
    });
  }, [
    headers,
    rawRows,
    mapping,
    categories,
    defaultExpenseCat,
    defaultIncomeCat,
    defaultPaymentMode,
    rowOverrides,
  ]);

  const validRows = previewRows.filter((r) => r.valid);

  if (!open) return null;

  async function handleImport() {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: validRows.map((r) => ({
            type: r.type,
            categoryId: r.categoryId,
            amount: r.amount,
            date: r.date,
            paymentMode: r.paymentMode,
            notes: r.notes || null,
            isRecurring: false,
            recurringInterval: null,
          })),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        showToast({
          title: "Import failed",
          description: body.error ?? "Please verify mapped rows.",
          variant: "error",
        });
        setImporting(false);
        return;
      }

      showToast({
        title: `Imported ${body.importedCount} transactions`,
        description: "All valid rows were saved to PostgreSQL.",
        variant: "success",
      });
      resetState();
      onImported();
      onClose();
    } catch {
      showToast({
        title: "Import failed",
        description: "Network error during CSV import.",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 id="csv-import-title" className="text-lg font-bold">
                Bulk Import Bank Statement CSV
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Map columns and preview transactions before importing to
                PostgreSQL
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {headers.length === 0 ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-950/50">
              <Upload className="h-10 w-10 text-emerald-600" />
              <p className="mt-3 text-sm font-semibold">
                Click to select a bank statement CSV file
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports standard Date / Amount / Type / Description / Debit &
                Credit columns (up to 1,000 rows)
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950">
                <div>
                  <span className="font-semibold">{fileName}</span> ·{" "}
                  <span className="text-slate-500">
                    {rawRows.length} rows detected
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetState}
                  className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Choose another file
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Date Column *
                  </label>
                  <select
                    value={mapping.dateCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, dateCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Select column</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Amount Column
                  </label>
                  <select
                    value={mapping.amountCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, amountCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Use Debit/Credit instead</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Debit / Withdrawal Col
                  </label>
                  <select
                    value={mapping.debitCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, debitCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">None</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Credit / Deposit Col
                  </label>
                  <select
                    value={mapping.creditCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, creditCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">None</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Type Column
                  </label>
                  <select
                    value={mapping.typeCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, typeCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Auto / Expense</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Notes / Description Col
                  </label>
                  <select
                    value={mapping.notesCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, notesCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">None</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Category Column
                  </label>
                  <select
                    value={mapping.categoryCol}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, categoryCol: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Fallback to Other/Salary</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Default Payment Mode
                  </label>
                  <select
                    value={defaultPaymentMode}
                    onChange={(e) =>
                      setDefaultPaymentMode(e.target.value as PaymentMode)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(PAYMENT_MODE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {validRows.length} valid
                  </span>
                  {previewRows.length - validRows.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                      <AlertCircle className="h-4 w-4" />
                      {previewRows.length - validRows.length} skipped
                    </span>
                  )}
                </div>
                <span className="text-slate-500">
                  Previewing {Math.min(previewRows.length, 50)} of{" "}
                  {previewRows.length} rows
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Mode</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRows.slice(0, 50).map((row) => {
                      const matchingCats = categories.filter(
                        (c) => c.type === row.type
                      );
                      return (
                        <tr
                          key={row.rowIndex}
                          className={
                            row.valid
                              ? ""
                              : "bg-rose-50/60 dark:bg-rose-950/20"
                          }
                        >
                          <td className="px-3 py-2">
                            {row.valid ? (
                              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Ready
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                {row.error}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {row.date || "—"}
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            {row.type}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.categoryId}
                              onChange={(e) =>
                                setRowOverrides((prev) => ({
                                  ...prev,
                                  [row.rowIndex]: {
                                    ...prev[row.rowIndex],
                                    categoryId: e.target.value,
                                  },
                                }))
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                            >
                              {matchingCats.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.paymentMode}
                              onChange={(e) =>
                                setRowOverrides((prev) => ({
                                  ...prev,
                                  [row.rowIndex]: {
                                    ...prev[row.rowIndex],
                                    paymentMode: e.target.value as PaymentMode,
                                  },
                                }))
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                            >
                              {Object.entries(PAYMENT_MODE_LABELS).map(
                                ([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                          <td className="tabular-nums whitespace-nowrap px-3 py-2 text-right font-semibold">
                            {row.amount > 0
                              ? formatCurrency(row.amount, currency)
                              : "—"}
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 text-slate-600 dark:text-slate-400">
                            {row.notes || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={importing || validRows.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            Import {validRows.length} Transactions
          </button>
        </div>
      </div>
    </div>
  );
}
