"use client";

import { useState, type FormEvent } from "react";
import type {
  PaymentMode,
  RecurringInterval,
  TransactionType,
} from "@prisma/client";
import { Loader2, Repeat, X } from "lucide-react";
import {
  PAYMENT_MODE_LABELS,
  RECURRING_INTERVAL_LABELS,
} from "@/lib/constants";
import { toDateInputValue } from "@/lib/format";
import type {
  SerializedCategory,
  SerializedTransaction,
} from "@/lib/queries/transactions";
import { transactionSchema } from "@/lib/validations/transaction";
import { useToast } from "@/components/providers/ToastProvider";

export function TransactionModal({
  onClose,
  onSaved,
  categories,
  editingTransaction,
}: {
  onClose: () => void;
  onSaved: () => void;
  categories: SerializedCategory[];
  editingTransaction: SerializedTransaction | null;
}) {
  const { showToast } = useToast();
  const [type, setType] = useState<TransactionType>(
    editingTransaction?.type ?? "EXPENSE"
  );
  const [categoryId, setCategoryId] = useState<string>(() => {
    if (editingTransaction) return editingTransaction.categoryId;
    return categories.find((c) => c.type === "EXPENSE")?.id ?? "";
  });
  const [amount, setAmount] = useState<string>(
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [date, setDate] = useState<string>(
    editingTransaction
      ? toDateInputValue(editingTransaction.date)
      : toDateInputValue(new Date())
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    editingTransaction?.paymentMode ?? "UPI"
  );
  const [notes, setNotes] = useState<string>(editingTransaction?.notes ?? "");
  const [isRecurring, setIsRecurring] = useState<boolean>(
    editingTransaction?.isRecurring ?? false
  );
  const [recurringInterval, setRecurringInterval] = useState<RecurringInterval>(
    editingTransaction?.recurringInterval ?? "MONTHLY"
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});

    const payload = {
      type,
      categoryId,
      amount: Number(amount),
      date,
      paymentMode,
      notes: notes.trim() ? notes.trim() : null,
      isRecurring,
      recurringInterval: isRecurring ? recurringInterval : null,
    };

    const parsed = transactionSchema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const nextErrors: Record<string, string> = {};
      for (const [key, msgs] of Object.entries(flat)) {
        if (msgs?.[0]) nextErrors[key] = msgs[0];
      }
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const url = editingTransaction
        ? `/api/transactions/${editingTransaction.id}`
        : "/api/transactions";
      const method = editingTransaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const body = await res.json();
      if (!res.ok) {
        if (body.fieldErrors) {
          const nextErrors: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(
            body.fieldErrors as Record<string, string[]>
          )) {
            if (msgs?.[0]) nextErrors[key] = msgs[0];
          }
          setErrors(nextErrors);
        }
        showToast({
          title: editingTransaction ? "Update failed" : "Could not add entry",
          description: body.error ?? "Please check your inputs.",
          variant: "error",
        });
        setSubmitting(false);
        return;
      }

      showToast({
        title: editingTransaction
          ? "Transaction updated"
          : "Transaction added",
        variant: "success",
      });
      onSaved();
      onClose();
    } catch {
      showToast({
        title: "Network error",
        description: "Unable to save transaction.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="tx-modal-title" className="text-lg font-bold">
            {editingTransaction ? "Edit Transaction" : "Add Transaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => handleTypeChange("EXPENSE")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                type === "EXPENSE"
                  ? "bg-white text-rose-600 shadow-xs dark:bg-slate-800 dark:text-rose-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("INCOME")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                type === "INCOME"
                  ? "bg-white text-emerald-600 shadow-xs dark:bg-slate-800 dark:text-emerald-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Amount
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="tabular-nums w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.amount}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
              />
              {errors.date && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.date}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-category"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
              >
                {filteredCategories.length === 0 && (
                  <option value="">No categories available</option>
                )}
                {filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.categoryId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-mode"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Payment Mode
              </label>
              <select
                id="tx-mode"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
              >
                {Object.entries(PAYMENT_MODE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              {errors.paymentMode && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.paymentMode}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Merchant, bill reference, or memo..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.notes && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.notes}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Repeat className="h-4 w-4 text-slate-500" />
                <span>Recurring transaction</span>
              </div>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
            </label>

            {isRecurring && (
              <div className="mt-3">
                <label
                  htmlFor="tx-interval"
                  className="mb-1 block text-xs font-medium text-slate-500"
                >
                  Frequency
                </label>
                <select
                  id="tx-interval"
                  value={recurringInterval}
                  onChange={(e) =>
                    setRecurringInterval(e.target.value as RecurringInterval)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-900"
                >
                  {Object.entries(RECURRING_INTERVAL_LABELS).map(
                    ([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    )
                  )}
                </select>
                {errors.recurringInterval && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {errors.recurringInterval}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || filteredCategories.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTransaction ? "Save Changes" : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
