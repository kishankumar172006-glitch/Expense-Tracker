"use client";

import type { CurrencyCode } from "@prisma/client";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { formatCurrency, formatDateUtc } from "@/lib/format";
import type { SerializedTransaction } from "@/lib/queries/transactions";

export function DeleteConfirmModal({
  transaction,
  currency,
  deleting,
  onCancel,
  onConfirm,
}: {
  transaction: SerializedTransaction | null;
  currency: CurrencyCode;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!transaction) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="delete-modal-title" className="text-base font-bold">
                Delete transaction?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This action permanently removes the entry from PostgreSQL.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between font-semibold">
            <span>{transaction.category.name}</span>
            <span className="tabular-nums">
              {formatCurrency(transaction.amount, currency)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatDateUtc(transaction.date)}
            {transaction.notes ? ` · ${transaction.notes}` : ""}
          </p>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
