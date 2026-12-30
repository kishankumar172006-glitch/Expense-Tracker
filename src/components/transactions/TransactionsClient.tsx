"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { CurrencyCode, PaymentMode, TransactionType } from "@prisma/client";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { PAYMENT_MODE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDateUtc } from "@/lib/format";
import type {
  PaginatedTransactions,
  SerializedCategory,
  SerializedTransaction,
} from "@/lib/queries/transactions";
import { useToast } from "@/components/providers/ToastProvider";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { TransactionModal } from "@/components/transactions/TransactionModal";
import { DeleteConfirmModal } from "@/components/transactions/DeleteConfirmModal";
import { CsvImportModal } from "@/components/transactions/CsvImportModal";

export function TransactionsClient({
  initialData,
  categories,
  currency,
}: {
  initialData: PaginatedTransactions;
  categories: SerializedCategory[];
  currency: CurrencyCode;
}) {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [data, setData] = useState<PaginatedTransactions>(initialData);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionType | "">("");
  const [categoryIdFilter, setCategoryIdFilter] = useState("");
  const [paymentModeFilter, setPaymentModeFilter] = useState<PaymentMode | "">(
    ""
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(
    () => searchParams.get("new") === "1"
  );
  const [editingTx, setEditingTx] = useState<SerializedTransaction | null>(
    null
  );
  const [deleteTx, setDeleteTx] = useState<SerializedTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const isFirstRender = useRef(true);

  const buildQueryString = useCallback(
    (targetPage: number, includePagination = true) => {
      const params = new URLSearchParams();
      if (includePagination) {
        params.set("page", String(targetPage));
        params.set("pageSize", "10");
      }
      if (search.trim()) params.set("search", search.trim());
      if (typeFilter) params.set("type", typeFilter);
      if (categoryIdFilter) params.set("categoryId", categoryIdFilter);
      if (paymentModeFilter) params.set("paymentMode", paymentModeFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      return params.toString();
    },
    [
      search,
      typeFilter,
      categoryIdFilter,
      paymentModeFilter,
      startDate,
      endDate,
      sortBy,
      sortOrder,
    ]
  );

  const fetchTransactions = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      try {
        const qs = buildQueryString(targetPage, true);
        const res = await fetch(`/api/transactions?${qs}`);
        if (!res.ok) throw new Error("Failed to fetch transactions");
        const result: PaginatedTransactions = await res.json();
        setData(result);
      } catch {
        showToast({
          title: "Failed to load transactions",
          variant: "error",
        });
      } finally {
        setLoading(false);
      }
    },
    [buildQueryString, showToast]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchTransactions(page);
    }, 250);
    return () => clearTimeout(timer);
  }, [
    page,
    search,
    typeFilter,
    categoryIdFilter,
    paymentModeFilter,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    fetchTransactions,
  ]);

  function resetFilters() {
    setSearch("");
    setTypeFilter("");
    setCategoryIdFilter("");
    setPaymentModeFilter("");
    setStartDate("");
    setEndDate("");
    setSortBy("date");
    setSortOrder("desc");
    setPage(1);
  }

  async function confirmDelete() {
    if (!deleteTx) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deleteTx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json();
        showToast({
          title: "Delete failed",
          description: body.error ?? "Unable to delete transaction.",
          variant: "error",
        });
        setDeleting(false);
        return;
      }
      showToast({ title: "Transaction deleted", variant: "success" });
      setDeleteTx(null);
      fetchTransactions(page);
    } catch {
      showToast({ title: "Network error", variant: "error" });
    } finally {
      setDeleting(false);
    }
  }

  async function handleExportCsv() {
    try {
      const qs = buildQueryString(1, false);
      const res = await fetch(`/api/transactions/export?${qs}`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast({
        title: "CSV export failed",
        variant: "error",
      });
    }
  }

  const visibleCategories = typeFilter
    ? categories.filter((c) => c.type === typeFilter)
    : categories;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, import CSVs, and manage your income & expense ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search notes or category..."
              aria-label="Search transactions"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as TransactionType | "");
              setCategoryIdFilter("");
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Types</option>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryIdFilter}
            onChange={(e) => {
              setCategoryIdFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Categories</option>
            {visibleCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type === "INCOME" ? "In" : "Out"})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment mode"
            value={paymentModeFilter}
            onChange={(e) => {
              setPaymentModeFilter(e.target.value as PaymentMode | "");
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Modes</option>
            {Object.entries(PAYMENT_MODE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort transactions"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(":") as [
                "date" | "amount",
                "asc" | "desc",
              ];
              setSortBy(field);
              setSortOrder(order);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amount:desc">Amount: High to Low</option>
            <option value="amount:asc">Amount: Low to High</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span>From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span>To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>
      </div>

      {/* Results Table / Cards */}
      <div
        className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity dark:border-slate-800 dark:bg-slate-900 ${
          loading ? "opacity-60" : ""
        }`}
      >
        {data.items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
              No matching transactions found
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try adjusting your filters or record a new transaction.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Notes</th>
                    <th className="px-5 py-3.5">Mode</th>
                    <th className="px-5 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.items.map((tx) => (
                    <tr
                      key={tx.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600 dark:text-slate-400">
                        {formatDateUtc(tx.date)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: tx.category.color }}
                          >
                            <CategoryIcon
                              name={tx.category.icon}
                              className="h-4 w-4"
                            />
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {tx.category.name}
                            </p>
                            {tx.isRecurring && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                                <Repeat className="h-3 w-3" />
                                {tx.recurringInterval}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="max-w-xs truncate px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {tx.notes || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {PAYMENT_MODE_LABELS[tx.paymentMode]}
                        </span>
                      </td>
                      <td
                        className={`tabular-nums whitespace-nowrap px-5 py-3.5 text-right font-bold ${
                          tx.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${tx.category.name} transaction`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTx(tx)}
                            aria-label={`Delete ${tx.category.name} transaction`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {data.items.map((tx) => (
                <div key={tx.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: tx.category.color }}
                      >
                        <CategoryIcon
                          name={tx.category.icon}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {tx.category.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatDateUtc(tx.date)} ·{" "}
                          {PAYMENT_MODE_LABELS[tx.paymentMode]}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-sm font-bold ${
                        tx.type === "INCOME"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"}
                      {formatCurrency(tx.amount, currency)}
                    </span>
                  </div>
                  {tx.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {tx.notes}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(tx);
                        setModalOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTx(tx)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 dark:border-rose-800/70 dark:text-rose-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Page <strong className="text-slate-900 dark:text-white">{data.page}</strong> of{" "}
                <strong className="text-slate-900 dark:text-white">{data.totalPages}</strong> ({data.total}{" "}
                {data.total === 1 ? "entry" : "entries"})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={data.page <= 1 || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={data.page >= data.totalPages || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {modalOpen && (
        <TransactionModal
          key={editingTx?.id ?? "new"}
          onClose={() => setModalOpen(false)}
          onSaved={() => fetchTransactions(page)}
          categories={categories}
          editingTransaction={editingTx}
        />
      )}

      <DeleteConfirmModal
        transaction={deleteTx}
        currency={currency}
        deleting={deleting}
        onCancel={() => setDeleteTx(null)}
        onConfirm={confirmDelete}
      />

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          setPage(1);
          fetchTransactions(1);
        }}
        categories={categories}
        currency={currency}
      />
    </div>
  );
}
