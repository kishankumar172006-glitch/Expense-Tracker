import Link from "next/link";
import type { CurrencyCode } from "@prisma/client";
import { AlertTriangle, CheckCircle2, Settings } from "lucide-react";
import { formatCurrency } from "@/lib/format";

export function BudgetProgressCard({
  totalExpenses,
  monthlyBudget,
  budgetUsedPercent,
  currency,
}: {
  totalExpenses: number;
  monthlyBudget: number | null;
  budgetUsedPercent: number | null;
  currency: CurrencyCode;
}) {
  if (!monthlyBudget || monthlyBudget <= 0 || budgetUsedPercent === null) {
    return (
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Budget Tracker
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Set a monthly spending budget in Settings to track threshold alerts.
          </p>
        </div>
        <Link
          href="/dashboard/settings"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
        >
          <Settings className="h-3.5 w-3.5" />
          Set Monthly Budget
        </Link>
      </div>
    );
  }

  const clampedPercent = Math.min(100, Math.max(0, budgetUsedPercent));
  const remaining = monthlyBudget - totalExpenses;

  const status =
    budgetUsedPercent > 90
      ? {
          bar: "bg-rose-500",
          badge:
            "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
          label: "High usage (>90%)",
          icon: AlertTriangle,
        }
      : budgetUsedPercent >= 75
        ? {
            bar: "bg-amber-500",
            badge:
              "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
            label: "Approaching limit (75%–90%)",
            icon: AlertTriangle,
          }
        : {
            bar: "bg-emerald-500",
            badge:
              "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
            label: "On track (<75%)",
            icon: CheckCircle2,
          };

  const StatusIcon = status.icon;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Budget Progress
          </h2>
          <p className="tabular-nums mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Spent{" "}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {formatCurrency(totalExpenses, currency)}
            </span>{" "}
            of {formatCurrency(monthlyBudget, currency)}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${status.badge}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          <span className="tabular-nums">{budgetUsedPercent.toFixed(1)}%</span>
          <span className="hidden sm:inline">· {status.label}</span>
        </span>
      </div>

      <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${status.bar}`}
          style={{ width: `${clampedPercent}%` }}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {remaining >= 0
            ? `${formatCurrency(remaining, currency)} remaining`
            : `${formatCurrency(Math.abs(remaining), currency)} over budget`}
        </span>
        <Link
          href="/dashboard/settings"
          className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
        >
          Adjust budget
        </Link>
      </div>
    </div>
  );
}
